
#ifndef SMARTHARNESS_TWAI_H
#define SMARTHARNESS_TWAI_H

#include <stdint.h>
#include "esp_err.h"
#include "smartharness_can.h"

#ifdef __cplusplus
extern "C" {
#endif

#define SH_TWAI_BITRATE 250000

typedef struct {
    int tx_gpio;
    int rx_gpio;
    uint32_t bitrate;
} sh_twai_config_t;

esp_err_t sh_twai_start(
    const sh_twai_config_t *config);

esp_err_t sh_twai_send(
    const sh_can_frame_t *frame,
    int timeout_ms);

esp_err_t sh_twai_receive(
    sh_can_frame_t *frame,
    int timeout_ms);

esp_err_t sh_twai_stop(void);

uint32_t sh_twai_rx_dropped_count(void);

#ifdef __cplusplus
}
#endif

#endif
