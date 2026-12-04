
#include <Arduino.h>
#include <WiFi.h>
#include <AsyncMqttClient.h>
#include <driver/twai.h>
#include <atomic>
#include "protocol.h"

#if __has_include("gateway_config.h")
#include "gateway_config.h"
#else
#include "gateway_config.example.h"
#endif

// ================= MQTT =================

AsyncMqttClient mqtt;
std::atomic<bool> mqttReady{false};

QueueHandle_t acknowledgements;

Fault pending[64];

size_t head = 0;
size_t count = 0;

uint16_t inflight = 0;

uint32_t wifiAttempt = 0;
uint32_t mqttAttempt = 0;

bool canReady = false;

const char* statusTopic =
    "smartharness/gateway/status";

// ================= CAN STATISTICS =================

uint32_t rxTotal = 0;
uint32_t rxA = 0;
uint32_t rxB = 0;
uint32_t rejected = 0;

uint32_t lastReport = 0;
uint32_t lastRxA = 0;
uint32_t lastRxB = 0;

bool wifiWasConnected = false;

// ================= CAN DECODING =================

void acceptFrame(
    uint32_t id,
    const uint8_t* data,
    size_t len,
    bool ext = false,
    bool rtr = false
) {
    rxTotal++;

    if (!ext && !rtr) {
        if (id == 0x080) {
            rxA++;
            lastRxA = millis();
        }

        if (id == 0x081) {
            rxB++;
            lastRxB = millis();
        }
    }

    // Affichage de la trame brute
    Serial.printf(
        "[CAN RX] ID=0x%03lX DLC=%u EXT=%d RTR=%d DATA=",
        (unsigned long)id,
        (unsigned int)len,
        ext,
        rtr
    );

    if (!rtr) {
        for (size_t i = 0; i < len && i < 8; i++) {
            Serial.printf("%02X ", data[i]);
        }
    }

    Serial.println();

    Fault f;

    if (!decodeFault(
        id, data, len, ext, rtr, false, f
    )) {
        rejected++;

        Serial.println(
            "[CAN ERROR] Trame rejetee par protocol.h"
        );

        return;
    }

    Serial.printf(
        "[DECODE OK] ECU=%c Circuit=%u "
        "Code=%u Voltage=%u mV Seq=%u\n",
        f.ecu,
        f.circuit,
        f.code,
        f.voltage,
        f.seq
    );

    if (count == 64) {
        Serial.println("[ERROR] MQTT queue full");
        return;
    }

    pending[(head + count) % 64] = f;
    count++;
}

// ================= SETUP =================

void setup() {

    Serial.begin(115200);
    delay(500);

    Serial.println();
    Serial.println("================================");
    Serial.println(" SMART HARNESS GATEWAY DEBUG");
    Serial.println("================================");

    acknowledgements =
        xQueueCreate(8, sizeof(uint16_t));

    if (!acknowledgements) {
        Serial.println("[FATAL] ACK queue");
        abort();
    }

    char clientId[40];

    snprintf(
        clientId,
        sizeof(clientId),
        "smartharness-%llx",
        ESP.getEfuseMac()
    );

    mqtt.setClientId(clientId);
    mqtt.setServer(MQTT_HOST, MQTT_PORT);

    if (strlen(MQTT_USERNAME)) {
        mqtt.setCredentials(
            MQTT_USERNAME,
            MQTT_PASSWORD
        );
    }

    mqtt.setWill(
        statusTopic,
        1,
        true,
        "{\"status\":\"offline\"}"
    );

    mqtt.onConnect([](bool sessionPresent) {

        mqttReady = true;

        Serial.println("[MQTT] CONNECTED");

        mqtt.publish(
            statusTopic,
            1,
            true,
            "{\"status\":\"online\"}"
        );
    });

    mqtt.onDisconnect(
        [](AsyncMqttClientDisconnectReason reason) {

            mqttReady = false;

            Serial.printf(
                "[MQTT] DISCONNECTED reason=%d\n",
                (int)reason
            );
        }
    );

    mqtt.onPublish([](uint16_t packetId) {
        xQueueSend(
            acknowledgements,
            &packetId,
            0
        );
    });

    // ================= WIFI =================

    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    Serial.println("[WIFI] Connecting...");

    Serial.printf(
        "[MQTT] Broker=%s:%d\n",
        MQTT_HOST,
        MQTT_PORT
    );

    // ================= TWAI =================

#if !SIMULATED_CAN

    twai_general_config_t general =
        TWAI_GENERAL_CONFIG_DEFAULT(
            (gpio_num_t)CAN_TX_PIN,
            (gpio_num_t)CAN_RX_PIN,
            TWAI_MODE_NORMAL
        );

    general.rx_queue_len = 64;

    twai_timing_config_t timing =
        TWAI_TIMING_CONFIG_250KBITS();

    twai_filter_config_t filter =
        TWAI_FILTER_CONFIG_ACCEPT_ALL();

    esp_err_t err =
        twai_driver_install(
            &general,
            &timing,
            &filter
        );

    if (err == ESP_OK) {
        err = twai_start();
    }

    canReady = (err == ESP_OK);

    Serial.printf(
        "[CAN] TX=%d RX=%d Speed=250 kbit/s\n",
        CAN_TX_PIN,
        CAN_RX_PIN
    );

    if (canReady) {
        Serial.println("[CAN] TWAI READY");
    } else {
        Serial.printf(
            "[CAN ERROR] Init failed: %s\n",
            esp_err_to_name(err)
        );
    }

#else

    Serial.println("[CAN] SIMULATION MODE");

#endif
}

// ================= MAIN LOOP =================

void loop() {

    uint32_t now = millis();

    // ---------- WIFI ----------

    bool wifiConnected =
        WiFi.status() == WL_CONNECTED;

    if (wifiConnected && !wifiWasConnected) {

        Serial.print("[WIFI] CONNECTED IP=");

        Serial.println(WiFi.localIP());
    }

    if (!wifiConnected && wifiWasConnected) {
        Serial.println("[WIFI] DISCONNECTED");
    }

    wifiWasConnected = wifiConnected;

    if (!wifiConnected) {

        if (now - wifiAttempt >= 10000) {

            wifiAttempt = now;
            WiFi.reconnect();
        }

    } else if (!mqttReady &&
               now - mqttAttempt >= 5000) {

        mqttAttempt = now;

        Serial.println("[MQTT] Connecting...");

        mqtt.connect();
    }

    // ---------- MQTT ACK ----------

    uint16_t ack;

    while (
        xQueueReceive(
            acknowledgements,
            &ack,
            0
        ) == pdTRUE
    ) {
        if (inflight && ack == inflight) {

            head = (head + 1) % 64;
            count--;
            inflight = 0;
        }
    }

    if (!mqttReady) {
        inflight = 0;
    }

    // ---------- CAN RECEIVE ----------

#if SIMULATED_CAN

    static uint32_t lastSample = 0;
    static uint16_t sequence[2] = {0, 0};
    static uint8_t step = 0;

    if (now - lastSample >= 2000) {

        lastSample = now;

        uint8_t circuit = step % 4 + 1;
        bool active = step < 4;

        uint16_t seq =
            ++sequence[circuit > 2];

        uint16_t voltage =
            active ? 0 : 3300;

        uint8_t data[8] = {
            circuit,
            uint8_t(active ? 1 : 0),
            uint8_t(voltage),
            uint8_t(voltage >> 8),
            uint8_t(active ? 3 : 1),
            uint8_t(seq),
            uint8_t(seq >> 8),
            1
        };

        acceptFrame(
            circuit <= 2 ? 0x080 : 0x081,
            data,
            8
        );

        step = (step + 1) % 8;
    }

#else

    if (canReady) {

        twai_message_t message;

        for (
            int i = 0;
            i < 16 &&
            twai_receive(&message, 0) == ESP_OK;
            i++
        ) {

            acceptFrame(
                message.identifier,
                message.data,
                message.data_length_code,
                message.extd,
                message.rtr
            );
        }

        twai_status_info_t status;

        if (
            twai_get_status_info(&status)
            == ESP_OK
        ) {

            if (status.state == TWAI_STATE_BUS_OFF) {

                Serial.println(
                    "[CAN ERROR] BUS OFF"
                );

                twai_initiate_recovery();

            } else if (
                status.state == TWAI_STATE_STOPPED
            ) {

                Serial.println("[CAN] Restarting");

                twai_start();
            }
        }
    }

#endif

    // ---------- MQTT PUBLICATION ----------

    if (mqttReady && !inflight && count) {

        char payload[180];
        char topic[40];

        faultJson(
            pending[head],
            payload,
            sizeof(payload)
        );

        snprintf(
            topic,
            sizeof(topic),
            "smartharness/ecu/%c/faults",
            pending[head].ecu == 'A' ? 'a' : 'b'
        );

        inflight = mqtt.publish(
            topic,
            1,
            false,
            payload
        );

        if (inflight) {

            Serial.printf(
                "[MQTT TX] %s %s\n",
                topic,
                payload
            );
        }
    }

    // ---------- STATISTICS EVERY 3s ----------

    if (now - lastReport >= 3000) {

        lastReport = now;

        Serial.println();
        Serial.println("------ GATEWAY STATUS ------");

        Serial.printf(
            "WIFI : %s\n",
            wifiConnected ? "CONNECTED" : "OFFLINE"
        );

        Serial.printf(
            "MQTT : %s\n",
            mqttReady ? "CONNECTED" : "OFFLINE"
        );

        Serial.printf(
            "CAN RX TOTAL : %lu\n",
            (unsigned long)rxTotal
        );

        Serial.printf(
            "ECU A RX : %lu\n",
            (unsigned long)rxA
        );

        Serial.printf(
            "ECU B RX : %lu\n",
            (unsigned long)rxB
        );

        Serial.printf(
            "REJECTED : %lu\n",
            (unsigned long)rejected
        );

        Serial.printf(
            "MQTT QUEUE : %u\n",
            (unsigned int)count
        );

#if !SIMULATED_CAN

        twai_status_info_t status;

        if (
            canReady &&
            twai_get_status_info(&status) == ESP_OK
        ) {

            Serial.printf(
                "CAN STATE : %d\n",
                (int)status.state
            );

            Serial.printf(
                "TX ERRORS : %lu\n",
                (unsigned long)status.tx_error_counter
            );

            Serial.printf(
                "RX ERRORS : %lu\n",
                (unsigned long)status.rx_error_counter
            );

            Serial.printf(
                "BUS ERRORS : %lu\n",
                (unsigned long)status.bus_error_count
            );

            Serial.printf(
                "RX MISSED : %lu\n",
                (unsigned long)status.rx_missed_count
            );
        }

#endif

        Serial.println("----------------------------");
    }

    delay(2);
}
