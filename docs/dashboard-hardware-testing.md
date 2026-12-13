# Dashboard — réception des diagnostics matériels sous Windows

Cette branche livre l'interface FR/EN, les thèmes sombre/clair et ses tests. La
validation matérielle reste à effectuer par l'équipe ECU/Gateway. Les tests PC
ne prouvent pas le fonctionnement électrique du CAN ni celui des capteurs.

## 1. Installer une copie dédiée

Installer Git, Node.js 24.x avec npm, Mosquitto et Chrome. Pour le Gateway,
installer PlatformIO (extension VS Code ou CLI). Ne pas remplacer une copie
contenant du travail non sauvegardé : utiliser un nouveau dossier.

```powershell
git clone --branch dashboard-hardware-testing --single-branch https://github.com/messak-amine/SmartHarness.git SmartHarness-hardware-test
Set-Location .\SmartHarness-hardware-test
Set-Location .\dashboard
npm.cmd ci
npm.cmd run build:flows
npm.cmd test
```

Utiliser `npm.cmd` évite l'appel à `npm.ps1` sans désactiver la protection
PowerShell. SQLite est embarquée ; aucun serveur SQLite séparé à installer.

## 2. Broker dédié au banc, sans arrêter un service existant

Le fichier `dashboard/mosquitto.conf` de la branche de base contient une IP
locale spécifique (`172.20.10.2`). Ne pas le lancer tel quel sur un autre PC.
La configuration ci-dessous utilise deux ports distincts d'un service 1883 :
1885 uniquement en boucle locale pour Node-RED, 1884 sur l'IP Wi-Fi du PC pour
le Gateway avec mot de passe. Vérifier que ces ports sont libres ; sinon choisir
deux ports libres et les reporter partout. Ne pas arrêter un processus inconnu.

Depuis `dashboard/`, dans le terminal du broker :

```powershell
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 1884,1885
ipconfig
$lan = Read-Host 'Adresse IPv4 Wi-Fi du PC (pas celle de la carte ESP32)'
$mqttTools = Join-Path $env:ProgramFiles 'Mosquitto'
New-Item -ItemType Directory -Force .runtime\hardware-broker | Out-Null
$storage = (Resolve-Path .runtime\hardware-broker).Path.Replace('\','/')
# Première création seulement : -c écraserait un fichier de mots de passe existant.
if (!(Test-Path "$storage/passwords")) {
    & "$mqttTools\mosquitto_passwd.exe" -c "$storage/passwords" esp32-gateway
}
@"
per_listener_settings true
listener 1885 127.0.0.1
allow_anonymous true
listener 1884 $lan
allow_anonymous false
password_file $storage/passwords
persistence true
persistence_location $storage/
persistence_file hardware-mqtt.db
autosave_interval 15
log_dest stdout
"@ | Set-Content -Encoding ascii .\mosquitto.local.conf
& "$mqttTools\mosquitto.exe" -c .\mosquitto.local.conf -v
```

Les mots de passe sont saisis interactivement. `.runtime/` et
`mosquitto.local.conf` sont ignorés par Git. Pour changer le mot de passe,
relancer `mosquitto_passwd` sans `-c`, puis redémarrer uniquement ce broker de banc.

PC et ESP32 doivent partager un réseau Wi-Fi privé de confiance, sans isolation
entre clients. Dans le pare-feu Windows, autoriser TCP 1884 uniquement sur le
profil privé et depuis l'IP du Gateway (ou le sous-réseau du banc si nécessaire).
Ne pas ouvrir 1880, 1881, 1885 ni créer de redirection de routeur. MQTT ici n'est
pas chiffré : utiliser un mot de passe propre au banc ; pour un réseau non fiable,
faire valider TLS par le responsable Gateway avant l'essai.

## 3. Démarrer le Dashboard

Dans un second terminal, depuis le même `dashboard/` :

```powershell
$env:MQTT_HOST = '127.0.0.1'
$env:MQTT_PORT = '1885'
$env:PORT = '1880' # Choisir un autre port libre si 1880 est déjà occupé.
$env:SH_RUNTIME_DIR = Join-Path $PWD '.runtime\hardware-dashboard'
$env:SH_DB_PATH = Join-Path $PWD 'data\hardware-events.sqlite'
npm.cmd start
```

Ouvrir <http://127.0.0.1:1880/dashboard/monitoring>. Le numéro suit `PORT` si
modifié. Cette procédure n'utilise pas `start-local.ps1`, qui vise le broker
1883. Elle conserve une base distincte de `data/events.sqlite`. Choisir le thème
et FR/EN dans l'en-tête ; les choix sont mémorisés dans ce navigateur.

## 4. Configurer le véritable ESP32 Gateway

Depuis la racine de la copie dédiée :

```powershell
Copy-Item firmware\gateway\include\gateway_config.example.h firmware\gateway\include\gateway_config.h
```

Faire cette copie uniquement si le fichier privé n'existe pas. Dans ce fichier
ignoré par Git, renseigner `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_HOST` (IP du PC),
`MQTT_PORT` = 1884, `MQTT_USERNAME` = `esp32-gateway` et `MQTT_PASSWORD`.
Le code fourni utilise CAN TX GPIO21 et RX GPIO22. Vérifier le câblage du
transceiver et la compatibilité électrique avant alimentation, avec le membre
responsable du Gateway. CANH/CANL, masse commune et terminaisons doivent être
validés par l'équipe matérielle ; ne pas brancher les lignes CAN directement aux GPIO.

```powershell
Set-Location firmware\gateway
pio run -e esp32-can
pio run -e esp32-can -t upload --upload-port COM5
pio device monitor --port COM5 --baud 115200
```

Remplacer COM5 par le port réel. Utiliser **esp32-can**, car `esp32-sim` produit
des diagnostics simulés. CAN : 250 kbit/s, identifiants standard 0x080 pour ECU A
(circuits 1/2), 0x081 pour ECU B (3/4), huit octets version 1 selon
[le contrat](../contracts/can_protocol.md). Le responsable ECU doit confirmer
le rôle A/B et les broches de son firmware effectivement flashé. Certains README
historiques décrivent encore un état logiciel antérieur ; vérifier aussi
`firmware/ecu_firmware/main/ecu_firmware.c`, qui contient désormais ADC et TWAI.

## 5. Vérifier des réceptions réelles

Ne pas lancer `npm.cmd run demo` ou un Gateway simulé pendant cet essai. Garder
un seul Gateway actif. Observer les messages depuis la boucle locale du broker :

```powershell
& "$env:ProgramFiles\Mosquitto\mosquitto_sub.exe" -h 127.0.0.1 -p 1885 -q 1 -t 'smartharness/#' -v
```

Les événements attendus ont exactement `ecu`, `circuit`, `fault_code`, `active`,
`voltage_mv`, `command_on`, `seq`, sur `smartharness/ecu/a/faults` ou
`smartharness/ecu/b/faults`. Le statut Gateway est indépendant, sur
`smartharness/gateway/status`. MQTT connecté ne prouve pas la présence des ECU.

Pour chacun des circuits 1 Phares, 2 Clignotants, 3 Feux stop, 4 Ventilation :

1. Vérifier le montage avec le responsable ECU et activer la commande.
2. Ouvrir l'interrupteur de panne prévu par le montage, sans court-circuit.
3. Observer la trame/log ECU, le JSON MQTT, puis une nouvelle ligne SQLite et
   une carte en panne. Le code attendu pour déconnexion est 1, actif vrai.
4. Rétablir le circuit avec commande ON : attendre le diagnostic explicite
   code 0, actif faux, puis une nouvelle ligne et « Résolution reçue ».
5. Vérifier que commande OFF seule n'efface pas une panne.

Depuis `dashboard/`, lire la base en mode lecture seule (adapter le chemin si changé) :

```powershell
@'
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync('data/hardware-events.sqlite',{readOnly:true});
console.log(db.prepare('SELECT COUNT(*) AS total FROM fault_events').get());
console.table(db.prepare('SELECT event_id,received_at,ecu,circuit,fault_code,active,voltage_mv,command_on,seq FROM fault_events ORDER BY event_id DESC LIMIT 12').all());
db.close();
'@ | node
```

Comparer le total SQLite au compteur global et les dernières lignes à Historique.
Les graphiques utilisent les 200 dernières réceptions au maximum ; les filtres
ne changent pas leurs statistiques. Les répétitions restent enregistrées.
L'heure UTC est celle de réception, pas celle de la panne physique. Une ancienne
résolution ne prouve pas la santé actuelle. Après redémarrage de Node-RED, les
archives restent et les quatre états courants redeviennent UNKNOWN.

## 6. Résultats logiciels et limites à valider sur banc

Version préparée : 23 tests unitaires et 11 tests d'intégration Windows réussis,
sans test ignoré, avec Chrome et le Gateway Python. Les tests utilisent leurs
ports libres et bases temporaires, jamais la base matérielle. Exécuter depuis
`dashboard/` : `npm.cmd test` et `npm.cmd run test:integration`. Pour activer les
scénarios facultatifs : `SH_PLAYWRIGHT_MODULE=playwright-core`,
`SH_BROWSER_CHANNEL=chrome`, `SH_GATEWAY_DIR` = racine absolue du dépôt,
`SH_PYTHON` = Python disposant des dépendances de `requirements.txt`.

À consigner par le collègue : carte/firmware flashé, circuit, action, logs CAN/MQTT,
IDs SQLite avant/après, délai et résultat. Tester aussi plusieurs pannes, perte
Wi-Fi, reprise MQTT et redémarrage Node-RED. Les seuils ADC, tensions réellement
transmises, protections électriques, stabilité CAN et délais physiques restent
à mesurer. La persistance MQTT dépend de la dernière sauvegarde lors d'un crash ;
les files mémoire sont bornées. Il n'existe pas de garantie exactement une fois
de bout en bout. Un PUBACK ne prouve pas l'insertion SQLite.

Arrêter les seuls processus de ces terminaux avec Ctrl+C. Ne pas supprimer la
base : elle constitue la preuve de l'essai. Le workflow Dashboard actuel vise
les PR vers `dev`, donc ne pas présenter son absence sur une PR vers `main`
comme une validation Ubuntu de cette branche.
