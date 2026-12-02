# Efectivo en el kiosco

El cliente elige **Efectivo · Aquí mismo** y mete billetes y monedas en el kiosco. La pantalla le va diciendo cuánto lleva y cuánto le falta. Al completar se imprime su ticket y su número. Si se pasó, el ticket dice **CAMBIO $X · recógelo en barra**, y la comanda de cocina dice **ENTREGAR CAMBIO $X**.

El kiosco **no da cambio**. Las máquinas que dan cambio cuestan de $25,000 a $60,000 más. Con este arreglo se entrega en barra, con el ticket como comprobante. Si después se quiere dar cambio desde el kiosco, se agrega una tolva de monedas sin cambiar el resto.

## Cómo se comporta

- **Solo acepta mientras alguien paga.** Fuera de una compra, el billetero y el monedero están apagados y rechazan todo, para que nadie meta dinero sin pedido.
- **Al completar el pago se apagan solos.** Si un billete entra justo después, queda anotado como "entró sin pedido" en el panel, para devolverlo si alguien reclama.
- **Si el cliente cancela con dinero adentro**, la pantalla pregunta primero. Al confirmar, imprime un **ticket de devolución** con el monto y un folio, y el cliente lo cambia en barra.
- **Si el cliente se va con dinero adentro**, a los 3 minutos sin actividad se imprime el ticket de devolución y el kiosco vuelve al inicio.
- **Si el kiosco se reinicia a media compra**, al volver revisa lo que pasó. Si el pago ya estaba completo, entrega el pedido. Si no, apaga el aceptador e imprime la devolución.
- **Sin aceptador conectado**, "Efectivo" vuelve a ser "toma tu ticket y paga en barra", como antes. Ese botón también queda siempre abajo, como "Prefiero pagar en barra".
- **En el panel del dueño**, la tarjeta *Efectivo en el kiosco* muestra:
  - cuánto dinero hay adentro;
  - el cambio y las devoluciones que salieron de barra;
  - la venta neta en efectivo;
  - un botón de **corte** para cuando se vacía la caja (se toca dos veces para confirmar).
- **Queda registro** de cada pieza, pago, cancelación y corte en `cobro/cobros.log`.

## Qué comprar

Los precios son aproximados: confírmalos antes de comprar. Puedo cotizarlos en tu Chrome como hicimos con lo demás.

| Pieza | Qué pedir exactamente | Aprox. |
|---|---|---|
| Billetero | Aceptador de billetes **para pesos mexicanos (MXN)**, con **salida de pulsos** y entrada de *inhibit/enable*, a 12 V. Ejemplos: ICT serie Tao/A7/V7 configurado MXN. Usado en Mercado Libre sale más barato; pide que acepte los billetes nuevos. | $2,500–6,000 |
| Monedero | Monedero multimoneda programable **CH-926** (aprende de 4 a 6 monedas), 12 V | $300–600 |
| Arduino | Arduino **Nano** o Uno, con su cable USB | $150–250 |
| Relevadores | Módulo de **2 relevadores** de 5 V | $50–90 |
| Fuente | Fuente de **12 V, 3 A** | $150–250 |
| Varios | Cables dupont, una cajita para el Arduino y **caja con llave** para el dinero | $100–300 |

**Total aproximado: $3,300–7,500**, la mayor parte en el billetero.

**Para tu papá (el pedestal):**
- Deja el hueco del frente del billetero y la ranura del monedero a unos **100–110 cm** del piso, junto a la pantalla.
- Mide el billetero y el monedero que compres antes de cortar.
- Debajo, una **caja con llave** donde caigan los billetes (el billetero trae su propia caja) y las monedas.

## Conexiones

```
                    ┌──────────── Arduino Nano ────────────┐
 Monedero CH-926    │                                        │
   COIN  ──────────►│ D2                                     │
   GND   ──────────►│ GND ◄── tierra común con la fuente 12 V│──── USB ──► mini PC
                    │                                        │
 Billetero          │                                        │
   PULSO ──────────►│ D3                                     │
   GND   ──────────►│ GND                                    │
   INHIBIT ◄────────│ D5 (o relevador 2 en su alimentación)  │
                    │ D4 ──► relevador 1 ──► 12 V del monedero│
                    └────────────────────────────────────────┘
 Fuente 12 V ──► monedero (a través del relevador 1) y billetero
```

- Las tierras (GND) de la fuente de 12 V, del monedero, del billetero y del Arduino van **todas juntas**.
- El monedero se apaga y se prende con el relevador 1: apagado rechaza las monedas.
- El billetero se bloquea con su línea **inhibit**. Si el tuyo no tiene, aliméntalo por el relevador 2. Revisa en su manual qué nivel lo bloquea y, si hace falta, cambia `ENCENDER_BILLETERO` en el programa del Arduino.

## Programar los aceptadores (una sola vez)

- **Billetero:** con sus DIP switches o su tarjeta de configuración, ponlo en modo pulsos con **1 pulso = $10**. Así, $20 = 2 pulsos, $50 = 5, $100 = 10, $200 = 20 y $500 = 50.
- **Monedero CH-926:** en su modo de aprendizaje (viene en su manual) enséñale cada moneda con **1 pulso = $1**: la de $1 = 1 pulso, $2 = 2, $5 = 5 y $10 = 10. Dale de 15 a 20 monedas de muestra de cada una.
- Si los programas distinto, cambia `VALOR_PULSO_BILLETE` y `VALOR_PULSO_MONEDA` en el programa del Arduino.

## Subir el programa al Arduino

1. Instala el **Arduino IDE** (arduino.cc). Los Nano clones necesitan además el driver **CH340**.
2. Abre `cobro/arduino/kioskito-efectivo/kioskito-efectivo.ino`.
3. Elige la placa: *Arduino Nano*. En los clones, procesador *ATmega328P (Old Bootloader)*.
4. Toca **Subir**.
5. Abre el *Monitor serie* a 9600 baudios. Debe decir `HOLA KIOSKITO 1`. Escribe `E` y mete una moneda: debe aparecer `M5`, `M10`, etc.

## Conectarlo al kiosco

1. Conecta el Arduino al mini PC por USB.
2. En Windows abre el **Administrador de dispositivos**, ve a **Puertos (COM y LPT)** y anota el puerto (por ejemplo `USB-SERIAL CH340 (COM3)`).
3. En `%LOCALAPPDATA%\Kioskito\cobro\config.json` pon el puerto:
   ```json
   "efectivo": { "puerto": "COM3", "billetes": [20, 50, 100, 200, 500], "monedas": [1, 2, 5, 10] }
   ```
4. Reinicia el mini PC. En la pantalla de pago debe salir **Efectivo · Aquí mismo**, y la pantalla de efectivo ya no muestra el letrero amarillo de "Modo prueba".

Con `billetes` y `monedas` se elige qué se anuncia en pantalla. Si el restaurante no quiere billetes de $500, quítalo de la lista **y** desactívalo en el billetero.

## Probar sin aparatos

```
node cobro/servidor.js --simular
```

Abre `http://127.0.0.1:4801/kiosko.html` y mete "dinero" desde otra terminal:

```
curl -X POST localhost:4801/api/efectivo/simular -H 'content-type: application/json' -d '{"valor":50}'
```

## Pruebas

```
node pruebas/efectivo.test.js            # 27: sesiones, caja, cortes, Arduino de mentira
node pruebas/navegador/efectivo.mjs      # 31: el kiosco de punta a punta
clang++ -std=c++17 -I pruebas/arduino pruebas/arduino/simular.cpp -o /tmp/kef && /tmp/kef   # 15: el programa del Arduino con pulsos reales simulados
```
