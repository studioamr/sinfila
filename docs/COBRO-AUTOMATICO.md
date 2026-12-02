# Cobro automático con Mercado Pago Point

El cliente elige "Tarjeta" y el monto aparece solo en la terminal. Paga acercando, insertando o deslizando la tarjeta, y el kiosco se entera por sí mismo de si el banco aprobó. Nadie del personal tiene que confirmar nada.

Para billetes y monedas en el mismo kiosco, ver [EFECTIVO.md](EFECTIVO.md).

## Cómo funciona

```
Pantalla del kiosco ──► servidor del kiosco (mini PC) ──► Mercado Pago ──► terminal Point Smart
        ▲                       │                                              │
        └──── "aprobado" ◄──────┴──── pregunta cada 1.5 s cómo va ◄────────────┘
```

- **El servidor del kiosco** (`cobro/servidor.js`) corre en el mismo mini PC. Guarda la clave de Mercado Pago, que nunca llega a la pantalla ni a internet público. Además sirve el kiosco desde `http://127.0.0.1:4801` con una copia local, así abre aunque se caiga el internet.
- **Sin servidor no se pierde nada.** Si el servidor no está corriendo o no tiene clave, el kiosco regresa solo al modo de antes: el personal confirma el pago con PIN.
- **El cliente tiene 3 minutos** para pagar en la terminal. La pantalla muestra la cuenta regresiva.
- **Si el banco rechaza la tarjeta**, el kiosco dice el motivo ("Fondos insuficientes", "Tu banco no autorizó el pago"…), aclara que no se hizo ningún cargo y ofrece "Intentar otra vez" o "Pagar en barra".
- **Si el cliente se arrepiente** y toca "Otra forma de pago", primero se cancela el cobro en la terminal.
- **Si el kiosco se reinicia a media compra** y el cliente sí pagó, al volver el kiosco revisa el cobro, entrega el pedido y lo imprime. Nadie paga sin recibir su pedido.
- **El personal siempre puede intervenir.** En la pantalla de cobro hay un enlace discreto, "Personal", que abre el PIN, por si la terminal cobró pero se perdió la conexión.
- **Queda registro** de cada cobro en `cobro/cobros.log` (referencia, orden, monto y resultado), para cuadrar con Mercado Pago al final del día. El CSV del panel trae el número de orden y de pago de Mercado Pago.

## Qué comprar

**Terminal Mercado Pago Point Smart 2**, o la Point Smart de primera generación. Las **Point Air y Point Mini no sirven**: Mercado Pago solo permite controlar la Point Smart desde un programa.

- Precio: en promoción ha estado entre $279 y $549 (precio de lista $4,499). Confírmalo en mercadopago.com.mx antes de comprar.
- Comisión: 3.5% + IVA por cobro al contado, sin renta mensual. A meses es más cara.
- **Debe quedar en la cuenta de Mercado Pago del restaurante**, porque el dinero cae ahí. Kioskito no toca el dinero.

## Instalarlo (unos 20 minutos, con el dueño del restaurante)

1. **Vincula la terminal** a la cuenta de Mercado Pago del restaurante desde la app de Mercado Pago, como cualquier Point. Debe quedar asignada a una tienda y una caja.
2. **Saca la clave (Access Token).** En la computadora del dueño, con su cuenta abierta:
   - Entra a mercadopago.com.mx/developers/panel, ve a **Tus integraciones** y toca **Crear aplicación**.
   - Ponle de nombre "Kioskito" y elige pagos presenciales (Point).
   - En **Credenciales de producción**, copia el **Access Token** (empieza con `APP_USR-`).
   - Es como la llave de la caja: no se manda por WhatsApp ni se pega en otro lado.
3. **Instala Node.js LTS** en el mini PC (nodejs.org) y luego corre `INSTALAR.bat`. El instalador copia el servidor, abre `config.json` para que pegues la clave y deja todo arrancando solo.
4. **Busca el id de la terminal.** En una ventana de comandos, dentro de `%LOCALAPPDATA%\Kioskito\cobro`:
   ```
   node servidor.js terminales
   ```
   Copia el id que sale (algo como `NEWLAND_N950__N950NCB801293324`) a `"terminalId"` en `config.json`.
5. **Ponla en modo PDV** (el modo en el que la controla el kiosco), si el paso anterior no dice `modo: PDV`:
   ```
   node servidor.js pdv NEWLAND_N950__N950NCB801293324
   ```
   Luego reinicia la terminal.
6. **Reinicia el mini PC.** Al arrancar, la pantalla de cobro ya no muestra el letrero amarillo de "Modo prueba".
7. **Haz un cobro real de prueba** con un producto barato y tu tarjeta, y luego devuélvelo desde la app de Mercado Pago.

`config.json` queda así (en `%LOCALAPPDATA%\Kioskito\cobro\`, nunca en GitHub):

```json
{
  "accessToken": "APP_USR-…",
  "terminalId": "NEWLAND_N950__…",
  "expiracion": "PT3M",
  "ticketEnTerminal": "no_ticket"
}
```

- `expiracion`: el tiempo que tiene el cliente para pagar. Mínimo `PT30S`, por defecto 3 minutos.
- `ticketEnTerminal`: con `no_ticket` la terminal no imprime voucher, porque el kiosco ya imprime su ticket. Ponle `seller_ticket` si el restaurante quiere el voucher.

## Probar sin terminal

- **En cualquier computadora:**
  ```
  node cobro/servidor.js --simular
  ```
  Abre `http://127.0.0.1:4801/kiosko.html`. La terminal es de mentira: aprueba sola a los 6 segundos y la pantalla dice "Modo prueba · no se cobra". Los pedidos de prueba salen marcados en el ticket y en el panel, y no cuentan como venta.
- **Con Mercado Pago de verdad pero sin dinero:** usa las **credenciales de prueba** de la aplicación y la terminal virtual `NEWLAND_N950__SBX0000001`. El kiosco lo detecta y también lo marca como prueba.

## Si algo falla

| En la pantalla | Qué pasa | Qué hacer |
|---|---|---|
| "La terminal tiene otro cobro abierto" | Quedó un cobro esperando en la terminal | Cancélalo en la terminal y toca "Intentar otra vez" |
| "No pudimos conectar con la terminal" | Sin internet o Mercado Pago no respondió | "Pagar en barra", o revisar el internet |
| "Perdimos la conexión con la terminal" | Se cayó la red a media compra | Mira la terminal: si dice aprobado, el personal confirma con PIN |
| Sale el teclado de PIN en vez del cobro automático | El servidor no está corriendo o le falta la clave | Revisa `cobro\servidor.log` y `config.json` |

## Pruebas

```
node pruebas/cobro.test.js              # 26: el servidor contra un Mercado Pago de mentira
node pruebas/navegador/cobro.mjs        # 26: el kiosco de punta a punta con la terminal simulada
```

Referencia: [API Orders de Mercado Pago Point](https://www.mercadopago.com.mx/developers/es/docs/mp-point/payment-processing).
