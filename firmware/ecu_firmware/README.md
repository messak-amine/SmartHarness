
# SmartHarness — ESP32 ECU Firmware

Embedded firmware for distributed automotive wiring harness fault detection, developed with ESP-IDF.

## Overview

The firmware supports two configurable ESP32 ECU nodes:

| ECU | Monitored Circuits |
|-----|--------------------|
| ECU A | Headlights (1), Indicators (2) |
| ECU B | Brake Lights (3), Ventilation (4) |

The ECU role is selected using ESP-IDF Kconfig.

## Features

- Configurable ECU A/B firmware architecture
- Push-button control and calibrated ADC1 voltage feedback on the physical bench
- Open-circuit fault detection with sample confirmation
- Automatic fault recovery detection
- Intermittent fault classification
- Independent fault monitoring per circuit
- Diagnostic event generation with sequence tracking
- CAN v1 frame encoding and transmission through the ESP32 TWAI controller
- Native C unit tests

## Firmware Structure

```text
firmware/ecu_firmware/
├── main/
│   ├── ecu_firmware.c
│   ├── sensor_sim.c / .h
│   ├── fault_detector.c / .h
│   ├── ecu_events.c / .h
│   ├── ecu_can_adapter.c / .h
│   ├── Kconfig.projbuild
│   └── CMakeLists.txt
├── tests/
│   ├── test_sensor_sim.c
│   ├── test_fault_detector.c
│   ├── test_ecu_events.c
│   ├── test_ecu_can_adapter.c
│   ├── run_tests.ps1
│   └── run_tests.sh
└── README.md
```

## Fault Detection

The [ECU application](main/ecu_firmware.c) reads the buttons every 20 ms with 40 ms of debounce. Every 250 ms it averages 16 ADC samples for each circuit and converts the result to millivolts.

| Circuit | Output GPIO | Button GPIO | ADC1 channel | Expected feedback when ON |
| --- | ---: | ---: | ---: | --- |
| A1 · Headlights | 25 | 33 | 6 | At least 1,200 mV |
| A2 · Indicators | 26 | 32 | 7 | At least 1,200 mV |
| B3 · Brake lights | 25 | 33 | 7 | At least 1,200 mV |
| B4 · Ventilation | 26 | 32 | 6 | At most 800 mV at the MOSFET drain |

The fan circuit uses inverted feedback. The detector checks the normalized signal, while the CAN frame carries the measured voltage. Three consecutive out-of-range readings confirm a fault. Three consecutive valid readings confirm recovery. Switching a circuit off resets the sample counters and preserves any active fault.

A second confirmed fault within 30 seconds of the previous one is classified locally as intermittent.

## CAN Diagnostic Interface

The ECUs transmit over a wired CAN bus at **250 kbit/s** using GPIO 5 for TX and GPIO 4 for RX. Each ESP32 connects to the bus through an external CAN transceiver.

| Parameter | Value |
|-----------|-------|
| ECU A Event ID | 0x080 |
| ECU B Event ID | 0x081 |
| Identifier Format | Standard 11-bit |
| Payload Length | 8 bytes |
| Protocol Version | 0x01 |

The firmware uses three local fault codes.

- `0` indicates no active fault.
- `1` indicates an open circuit.
- `2` indicates an intermittent fault locally. CAN v1 carries it as code `1`.

The [ECU adapter](main/ecu_can_adapter.c) maps events to the [CAN v1 format](../../contracts/can_protocol.md). The [shared codec](../components/smartharness_can/) encodes each frame, and the [TWAI driver](../components/smartharness_twai/) submits it to the bus.

The bench firmware also sends periodic status frames every two seconds. The gateway can receive these while the circuit state stays unchanged.

## Build

Use ESP-IDF v5.5.6 with the ESP32 target.

```bash
cd firmware/ecu_firmware
idf.py set-target esp32
idf.py menuconfig
idf.py build
```

In `menuconfig`, open **SmartHarness ECU Configuration → Select ECU role**. Build and flash one board as ECU A and the other as ECU B. The [ESP32 gateway](../gateway/README.md) uses the `esp32-can` build on the third board.

## Testing

Run the native tests from the repository root. These tests use simulated sensor inputs to exercise the detector, event generation and CAN adapter on a host computer.

### Windows PowerShell

```powershell
.\firmware\ecu_firmware\tests\run_tests.ps1
```

### Linux

```bash
bash firmware/ecu_firmware/tests/run_tests.sh
```

### Test results on the hardware revision

The [threshold assertion](tests/test_fault_detector.c#L45) still expects the original 2,500 mV simulation value. It fails against the [1,200 mV LED threshold](main/fault_detector.h) used on the working bench.

See the [hardware photos and ECU A measurements](../../README.md#hardware-in-operation) for the physical setup.
