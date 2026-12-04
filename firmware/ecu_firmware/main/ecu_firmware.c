
#include <stdbool.h>
#include <stdint.h>

#include "esp_log.h"
#include "esp_timer.h"
#include "esp_err.h"
#include "sdkconfig.h"

#include "driver/gpio.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_cali_scheme.h"

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#include "fault_detector.h"
#include "ecu_events.h"
#include "ecu_can_adapter.h"
#include "smartharness_twai.h"

#define POLL_MS          20
#define DEBOUNCE_MS      40
#define DIAG_MS          250
#define ADC_SAMPLES      16
#define FAN_MAX_ON_MV    800
#define CAN_TX_GPIO      5
#define CAN_RX_GPIO      4

typedef struct {
    uint8_t id;
    const char *name;

    gpio_num_t output;
    gpio_num_t button;
    adc_channel_t adc_channel;

    bool inverted_feedback;
    bool command_on;

    bool raw_button;
    bool stable_button;
    uint32_t button_changed_ms;

    uint16_t voltage_mv;

    sh_fault_detector_t detector;

    bool pending;
    sh_can_frame_t pending_frame;

} circuit_t;

#if defined(CONFIG_SH_ECU_B)

static const char *TAG = "ECU_B";
static const char ECU_ROLE = 'B';

static circuit_t circuits[2] = {
    {
        .id = 3,
        .name = "LED B",
        .output = GPIO_NUM_25,
        .button = GPIO_NUM_33,
        .adc_channel = ADC_CHANNEL_7
    },
    {
        .id = 4,
        .name = "Ventilation",
        .output = GPIO_NUM_26,
        .button = GPIO_NUM_32,
        .adc_channel = ADC_CHANNEL_6,
        .inverted_feedback = true
    }
};

#else

static const char *TAG = "ECU_A";
static const char ECU_ROLE = 'A';

static circuit_t circuits[2] = {
    {
        .id = 1,
        .name = "LED 1",
        .output = GPIO_NUM_25,
        .button = GPIO_NUM_33,
        .adc_channel = ADC_CHANNEL_6
    },
    {
        .id = 2,
        .name = "LED 2",
        .output = GPIO_NUM_26,
        .button = GPIO_NUM_32,
        .adc_channel = ADC_CHANNEL_7
    }
};

#endif

static adc_oneshot_unit_handle_t adc_handle;
static adc_cali_handle_t cali_handle;

static uint16_t next_seq = 0;

/* Initialisation des sorties et boutons */
static void init_gpio(void)
{
    for (int i = 0; i < 2; i++) {

        circuit_t *c = &circuits[i];

        gpio_config_t out = {
            .pin_bit_mask = 1ULL << c->output,
            .mode = GPIO_MODE_OUTPUT
        };

        ESP_ERROR_CHECK(gpio_config(&out));
        ESP_ERROR_CHECK(gpio_set_level(c->output, 0));

        gpio_config_t in = {
            .pin_bit_mask = 1ULL << c->button,
            .mode = GPIO_MODE_INPUT,
            .pull_up_en = GPIO_PULLUP_ENABLE,
            .pull_down_en = GPIO_PULLDOWN_DISABLE,
            .intr_type = GPIO_INTR_DISABLE
        };

        ESP_ERROR_CHECK(gpio_config(&in));

        c->raw_button = gpio_get_level(c->button) == 0;
        c->stable_button = c->raw_button;

        sh_fault_detector_init(&c->detector);
    }
}

/* Initialisation ADC1 et calibration */
static void init_adc(void)
{
    adc_oneshot_unit_init_cfg_t unit_cfg = {
        .unit_id = ADC_UNIT_1
    };

    ESP_ERROR_CHECK(
        adc_oneshot_new_unit(&unit_cfg, &adc_handle)
    );

    adc_oneshot_chan_cfg_t channel_cfg = {
        .atten = ADC_ATTEN_DB_12,
        .bitwidth = ADC_BITWIDTH_12
    };

    for (int i = 0; i < 2; i++) {
        ESP_ERROR_CHECK(
            adc_oneshot_config_channel(
                adc_handle,
                circuits[i].adc_channel,
                &channel_cfg
            )
        );
    }

    adc_cali_line_fitting_config_t cali_cfg = {
        .unit_id = ADC_UNIT_1,
        .atten = ADC_ATTEN_DB_12,
        .bitwidth = ADC_BITWIDTH_12,
        .default_vref = 1100
    };

    ESP_ERROR_CHECK(
        adc_cali_create_scheme_line_fitting(
            &cali_cfg,
            &cali_handle
        )
    );
}

/* Moyenne de 16 mesures ADC */
static bool read_voltage(
    adc_channel_t channel,
    uint16_t *voltage)
{
    int sum = 0;

    for (int i = 0; i < ADC_SAMPLES; i++) {

        int raw = 0;

        if (adc_oneshot_read(
                adc_handle,
                channel,
                &raw) != ESP_OK) {
            return false;
        }

        sum += raw;
    }

    int average = sum / ADC_SAMPLES;
    int mv = 0;

    if (adc_cali_raw_to_voltage(
            cali_handle,
            average,
            &mv) != ESP_OK) {
        return false;
    }

    if (mv < 0) mv = 0;
    if (mv > 3300) mv = 3300;

    *voltage = (uint16_t)mv;

    return true;
}

/* Boutons avec anti-rebond */
static void update_button(
    circuit_t *c,
    uint32_t now)
{
    bool pressed = gpio_get_level(c->button) == 0;

    if (pressed != c->raw_button) {
        c->raw_button = pressed;
        c->button_changed_ms = now;
    }

    if (pressed != c->stable_button &&
        now - c->button_changed_ms >= DEBOUNCE_MS) {

        c->stable_button = pressed;

        if (pressed) {

            c->command_on = !c->command_on;

            gpio_set_level(
                c->output,
                c->command_on ? 1 : 0
            );

            ESP_LOGI(
                TAG,
                "Circuit %u : %s",
                (unsigned)c->id,
                c->command_on ? "ON" : "OFF"
            );
        }
    }
}

/* Initialisation du bus CAN */
static void init_can(void)
{
    sh_twai_config_t config = {
        .tx_gpio = CAN_TX_GPIO,
        .rx_gpio = CAN_RX_GPIO,
        .bitrate = SH_TWAI_BITRATE
    };

    ESP_ERROR_CHECK(sh_twai_start(&config));

    ESP_LOGI(TAG, "CAN initialise : 250 kbit/s");
}

/* Transmission d'un evenement en attente */
static void send_pending(circuit_t *c)
{
    if (!c->pending) return;

    esp_err_t err = sh_twai_send(
        &c->pending_frame,
        20
    );

    if (err == ESP_OK) {

        ESP_LOGI(
            TAG,
            "CAN TX OK : ID=0x%03lX circuit=%u",
            (unsigned long)c->pending_frame.identifier,
            (unsigned)c->id
        );

        c->pending = false;

    } else {

        ESP_LOGW(
            TAG,
            "CAN TX attente : %s",
            esp_err_to_name(err)
        );
    }
}

/* Acquisition et diagnostic */
static void update_diagnostic(
    circuit_t *c,
    uint32_t now)
{
    if (!read_voltage(
            c->adc_channel,
            &c->voltage_mv)) {

        ESP_LOGW(TAG, "Erreur acquisition ADC");
        return;
    }

    send_pending(c);

    if (c->pending) return;

    uint16_t diagnostic_mv = c->voltage_mv;

    /*
     * Le drain MOSFET est bas lorsque
     * le ventilateur est commande ON.
     *
     * Normalisation pour le detecteur
     * original qui attend une tension haute.
     */
    if (c->inverted_feedback) {

        diagnostic_mv =
            c->voltage_mv <= FAN_MAX_ON_MV
            ? 3300 : 0;
    }

    sh_fault_transition_t transition =
        sh_fault_detector_update(
            &c->detector,
            c->command_on,
            diagnostic_mv,
            now
        );

    sh_ecu_event_t event;

    if (sh_ecu_event_build(
            ECU_ROLE,
            c->id,
            transition,
            c->voltage_mv,
            c->command_on,
            &next_seq,
            &event)) {

        if (sh_ecu_can_encode(
                &event,
                &c->pending_frame)) {

            c->pending = true;

            ESP_LOGW(
                TAG,
                "EVENT circuit=%u code=%u ADC=%u mV seq=%u",
                (unsigned)c->id,
                (unsigned)event.fault_code,
                (unsigned)c->voltage_mv,
                (unsigned)event.sequence
            );

            send_pending(c);
        }
    }
}

/* Transmission periodique pour tester le bus CAN */
static void send_test_status(circuit_t *c)
{
    if (c->pending) {
        ESP_LOGW(TAG, "TEST TX: evenement en attente");
        return;
    }

    bool active =
        c->detector.state != SH_FAULT_NORMAL;

    sh_fault_event_t event = {
        .ecu = ECU_ROLE,
        .circuit = c->id,
        .fault_code = active ? 1 : 0,
        .voltage_mv = c->voltage_mv,
        .command_on = c->command_on,
        .active = active,
        .sequence = ++next_seq
    };

    sh_can_frame_t frame;

    if (!sh_can_encode_fault(&event, &frame)) {
        ESP_LOGE(TAG, "TEST TX: encodage impossible");
        return;
    }

    esp_err_t err = sh_twai_send(&frame, 100);

    if (err == ESP_OK) {
        ESP_LOGI(
            TAG,
            "TEST TX OK: ID=0x%03lX Circuit=%u ADC=%u",
            (unsigned long)frame.identifier,
            (unsigned)c->id,
            (unsigned)c->voltage_mv
        );
    } else {
        ESP_LOGE(
            TAG,
            "TEST TX ERROR: %s",
            esp_err_to_name(err)
        );
    }
}

/* Programme principal */
void app_main(void)
{
    ESP_LOGI(
        TAG,
        "SmartHarness ECU %c - HARDWARE MODE",
        ECU_ROLE
    );

    init_gpio();
    init_adc();
    init_can();

   uint32_t last_diag = 0;
uint32_t last_report = 0;
uint32_t last_test = 0;

    while (true) {

        uint32_t now =
            (uint32_t)(esp_timer_get_time() / 1000);

        for (int i = 0; i < 2; i++) {
            update_button(&circuits[i], now);
        }

        if (now - last_diag >= DIAG_MS) {

            last_diag = now;

            for (int i = 0; i < 2; i++) {
                update_diagnostic(&circuits[i], now);
            }
        }

        if (now - last_report >= 1000) {

            last_report = now;

            for (int i = 0; i < 2; i++) {

                circuit_t *c = &circuits[i];

                ESP_LOGI(
                    TAG,
                    "Circuit %u | %s | CMD=%s | ADC=%u mV | DIAG=%s",
                    (unsigned)c->id,
                    c->name,
                    c->command_on ? "ON" : "OFF",
                    (unsigned)c->voltage_mv,
                    c->detector.state == SH_FAULT_NORMAL
                        ? "NORMAL" : "FAULT"
                );
            }
        }
	/* Test periodique CAN toutes les 2 secondes */
if (now - last_test >= 2000) {

    last_test = now;

    for (int i = 0; i < 2; i++) {
        send_test_status(&circuits[i]);
    }
}
        /* Vider la file de reception CAN */
        sh_can_frame_t received;

        while (sh_twai_receive(
                   &received, 0) == ESP_OK) {
            /* Les ECU emettent les diagnostics.
             * Les requetes CAN seront integrees
             * dans une prochaine version.
             */
        }

        vTaskDelay(pdMS_TO_TICKS(POLL_MS));
    }
}
