
idf_component_register(
    SRCS
        "ecu_firmware.c"
        "sensor_sim.c"
        "fault_detector.c"
        "ecu_events.c"
        "ecu_can_adapter.c"

    INCLUDE_DIRS "."

    REQUIRES
        smartharness_can
        smartharness_twai

    PRIV_REQUIRES
        esp_timer
        freertos
        log
        esp_driver_gpio
        esp_adc
)
