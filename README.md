# SmartHarness

An indicator goes dark. Did someone switch it off, or did a wire come loose? SmartHarness compares the switch command with the voltage at the load to tell the difference.

We **built and tested the complete automotive wiring harness prototype on three ESP32 boards**. Two act as electronic control units (ECUs). The third passes their CAN messages to a local dashboard over Wi-Fi.

![Powered SmartHarness bench with three ESP32 boards, illuminated LEDs, the fan and the live dashboard on a laptop](docs/assets/bench-running.jpg)

## What we measured on the bench

Four push buttons control three LEDs and a fan. The phone shows two healthy circuits on ECU A, with the headlights off at **0.14 V** and the indicators on at **2.38 V**.

<p align="center">
  <img src="docs/assets/bench-wiring.jpg" width="74%" alt="Overhead view of the breadboards, CAN transceivers, buttons, LEDs and fan">
  <img src="docs/assets/ecu-a-readings.jpg" width="23.5%" alt="Phone displaying ECU A readings of 0.14 V for the headlights and 2.38 V for the indicators">
</p>

**Why we changed the threshold.** Our simulator used 3.3 V for a healthy LED. The 2.5 V cutoff we started with would have flagged the working indicator at 2.38 V as disconnected. We lowered the cutoff to 1.2 V on the bench.

| Circuit | Controller | CAN ID | Expected voltage when on |
| --- | --- | --- | --- |
| 1 · Headlights | ECU A | `0x080` | LED 1 ≥ 1.2 V |
| 2 · Indicators | ECU A | `0x080` | LED 2 ≥ 1.2 V |
| 3 · Brake lights | ECU B | `0x081` | LED 3 ≥ 1.2 V |
| 4 · Ventilation | ECU B | `0x081` | MOSFET drain ≤ 0.8 V |

The fan’s MOSFET pulls the drain low when switched on. That reading tells us about the electrical circuit, but it cannot confirm that the blades are turning.

## From a loose wire to a dashboard alert

![Diagnostic events flow from two ECUs over CAN to the gateway, through Mosquitto to the Node-RED dashboard, and into SQLite](docs/assets/system-architecture.png)

1. **Detect the fault.** Every 250 ms, each ECU averages 16 voltage samples per circuit. If the indicators are on and three consecutive readings fall below 1.2 V, ECU A reports an open circuit.
2. **Send the diagnosis.** ECU A sends an eight-byte frame over the 250 kbit/s CAN bus. The gateway decodes it and publishes JSON to Mosquitto on `smartharness/ecu/a/faults` using MQTT QoS 1.
3. **Record the event.** Node-RED checks the message, timestamps it on arrival, saves it in SQLite and highlights the indicators on the dashboard.
4. **Confirm recovery.** Switching the indicators off leaves the fault active. The ECU clears it after three good readings with the indicators on.

## Following one fault through the dashboard

This virtual CAN run shows **one active fault** across **13 received messages**. The history includes recoveries and repeated reports. On the bench, each circuit also reports its status every two seconds.

![Node-RED dashboard with the indicator fault highlighted on the vehicle](docs/assets/dashboard-overview.png)

The **Circuits** view shows why the indicators are red. Circuit 2 has an ON command, **0 mV** of feedback and sequence number **7**.

![Circuit details with the indicator disconnection and three recovery reports](docs/assets/dashboard-circuits.png)

In the corresponding CAN frame, `03` combines the ON command and active fault. The codec stores voltage and sequence in little-endian order.

| CAN ID | Circuit | Fault code | Voltage (mV) | Flags | Sequence | Version |
| --- | --- | --- | --- | --- | --- | --- |
| `0x080` | `02` | `01` | `00 00` | `03` | `07 00` | `01` |

In **Historique**, follow circuit `A / 2` from the bottom up. The wire disconnects at sequence **3**, reconnects at **4** and disconnects again at **7**.

![SQLite history filtered to ECU A with timestamps, voltages and sequence numbers](docs/assets/dashboard-history.png)

## Try it locally

### Dashboard demo

On Windows, install Node.js 24 and add Mosquitto to `PATH`. Disconnect the hardware gateway to keep demo messages separate. Open three PowerShell terminals.

| Terminal | Folder | Commands |
| --- | --- | --- |
| 1 · Broker | Repository root | `mosquitto -c .\broker\mosquitto.conf -v` |
| 2 · Dashboard | `dashboard` | `npm.cmd ci` on first use, then `npm.cmd start` |
| 3 · Demo | `dashboard` | Once the dashboard loads, run `npm.cmd run demo` |

After step 2, open `127.0.0.1:1880/dashboard/monitoring`. Expect eight new entries after step 3, one fault and one recovery per circuit.

### Physical bench

Use an isolated low-voltage bench, separate from vehicle wiring. Connect each ESP32 to a CAN transceiver, share CANH, CANL and ground, and terminate both ends of the bus.

| Circuit | Output GPIO | Button GPIO | ADC1 channel |
| --- | ---: | ---: | ---: |
| A1 · Headlights | 25 | 33 | 6 |
| A2 · Indicators | 26 | 32 | 7 |
| B3 · Brake lights | 25 | 33 | 7 |
| B4 · Ventilation | 26 | 32 | 6 |

1. **ECUs.** Use GPIO 5 for CAN TX and GPIO 4 for RX. In `firmware/ecu_firmware`, run `idf.py set-target esp32` with ESP-IDF 5.5.6. Select ECU A in `idf.py menuconfig`, then run `idf.py -p COM3 flash` using your board’s port. Repeat the selection and flash for ECU B.
2. **Broker.** Stop the demo broker. In `dashboard/mosquitto.conf`, set the LAN listener to the PC’s Wi-Fi address and keep the loopback listener. From `dashboard`, run `mosquitto -c .\mosquitto.conf -v` alongside Node-RED. The broker allows anonymous access, so use an isolated lab network.
3. **Gateway.** In `firmware/gateway/include`, copy `gateway_config.example.h` to `gateway_config.h`. Set the Wi-Fi credentials and CAN pins, then point `MQTT_HOST` to the PC. From `firmware/gateway`, flash the board with `pio run -e esp32-can -t upload` in PlatformIO. The default `esp32-sim` target simulates CAN traffic.

Press a button on each ECU and compare the dashboard’s command and voltage with the actual load.

### Software checks

From the repository root, use a Python 3.12 environment with Mosquitto on `PATH`. The simulator prints decoded CAN messages. The last command runs the integration and network checks.

```powershell
python -m pip install -r requirements.txt
python -m simulator.main
python scripts/run_demo.py
```

## Team contributions

| Team member | Contribution |
| --- | --- |
| **Oualid Ouarrach** | Implemented open-circuit detection, intermittent fault tracking and recovery on both ECUs. |
| **Amine Messak** | Wrote the CAN codec in C, implemented the ESP32 TWAI driver with a FreeRTOS receive queue and added automated frame tests. |
| **Hamid Zemrour** | Built the ESP32 gateway that translates CAN frames into MQTT messages over Wi-Fi. |
| **Noureddine Ogad** | Built the Node-RED dashboard, stored events in SQLite and tested MQTT session recovery. |
| **Anass Lazar** | Integrated the hardware and tested end-to-end communication and network reliability. |

## Project context

We developed SmartHarness under the supervision of **Pr. Amine Rghioui** for the **Réseaux et IoT** module at the Faculté des Sciences d’Agadir, Université Ibn Zohr.

Master d’Excellence en Ingénierie Informatique et Systèmes Embarqués · 2026–2027
