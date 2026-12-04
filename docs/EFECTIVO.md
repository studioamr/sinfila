# Efectivo en el kiosco

El cliente elige **Efectivo · Aquí mismo** y mete billetes y monedas en el kiosco. La pantalla le va diciendo cuánto lleva y cuánto le falta. Al completar se imprime su ticket y su número. Si se pasó, el ticket dice **CAMBIO $X · recógelo en barra**, y la comanda de cocina dice **ENTREGAR CAMBIO $X**.

El kiosco **no da cambio**. Dar cambio exige un reciclador de billetes (un distribuidor chino lo anuncia en US$580–700, unos $10,500–12,700) más una tolva de monedas y otro protocolo de comunicación; calculo de $12,000 a $25,000 más, sin cotizar formalmente. Con este arreglo se entrega en barra, con el ticket como comprobante. Si después se quiere dar cambio desde el kiosco, se agrega una tolva de monedas sin cambiar el resto.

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

## Qué comprar (cotizado en Mercado Libre el 2-dic-2026)

| Pieza | Producto | Precio | Link |
|---|---|---|---|
| Billetero | **TOP TP74 Slim**, 12 V, "configurado para todos los billetes mexicanos, incluidos los nuevos de $100, $50 y $20". +50 vendidos, garantía de 1 mes | $2,899 | [ver](https://www.mercadolibre.com.mx/aceptador-de-billetes-top-tp74-slim/up/MLMU3131564842) |
| Monedero | **TUOMO programable multimoneda** (tipo CH-926, 6 monedas), ya programado para $1, $2, $5 y $10. +1000 vendidos | $295 | [ver](https://www.mercadolibre.com.mx/monedero-electrico-tuomo-programable-multimoneda-para-arcades-con-6-ranuras-y-reconocimiento-de-monedas-de-1-2-5-y-10-pesos/p/MLM63669813) |
| Arduino | **Nano V3 compatible**, CH340, USB tipo C, **pines soldados** | $94 | [ver](https://www.mercadolibre.com.mx/placa-nano-v3-compatible-arduino-ch340-tipo-c-pines-soldados/p/MLM2039725516) |
| Relevadores | **Módulo de 2 relevadores** de 5 V | $60 | [ver](https://www.mercadolibre.com.mx/modulo-relevador-de-2-canales/p/MLM62377318) |
| Fuente | **12 V, 3 A, 36 W** | $110 | [ver](https://www.mercadolibre.com.mx/fuente-conmutada-12v-3a-36w-para-cctv-lait-led-vertical/p/MLM58470515) |
| Cables | **Jumpers hembra-hembra**, 40 piezas | $55 | [ver](https://www.mercadolibre.com.mx/cables-jumper-hembra-hembra-20cm-40pzas-para-arduino-dupont/p/MLM46797234) |
| | | **$3,513** | |

Los precios cambian: confírmalos al comprar. Además hace falta una caja con llave para el dinero, que puede hacer tu papá.

**Antes de pagar el billetero, pregúntale al vendedor** (con el botón *Preguntar*):

> ¿El TP74 tiene salida de pulsos y entrada de inhibit? ¿Se puede poner en 1 pulso por cada $10 con los dip switches? ¿Acepta los billetes de $200 y $500 nuevos?

Si no tiene *inhibit*, sirve igual: se alimenta por el segundo relevador.

**Al recibir el monedero**, conéctalo al Arduino, abre el Monitor serie, escribe `E` y mete una moneda de $5. Debe salir `M5`. Si sale otro número, cambia `VALOR_PULSO_MONEDA` en el programa.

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
