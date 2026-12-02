# Auditoría del software Kioskito · 1-dic-2026

Revisé el kiosco, el motor de ventas, el panel del dueño, el editor de menú, el modo sin internet y el selector de restaurante, con Gazpachos Boulevard, El Infierno y el menú genérico. Todo lo de abajo quedó corregido y probado, salvo lo que está en "Pendiente".

**Pruebas automáticas: 113, todas bien.** Motor 19 · auditoría 22 · Gazpachos 52 · El Infierno 20, sin errores en consola.

---

## 1. Fallas graves (afectaban al cliente o al dinero)

| # | Qué pasaba | Por qué importa | Arreglo |
|---|---|---|---|
| 1 | **El combo podía bajar la calidad.** 2 tacos de filete → "Paquete Infierno por $17 más" y se los cambiaba por bistec. Un gazpacho grande → Combo Antojo, que trae uno mediano | El cliente paga más y recibe menos: queja segura | Los combos ahora dicen qué tamaño o carne traen, y **nunca** reemplazan algo mejor que lo que incluyen |
| 2 | **La cocina no sabía qué traía un combo.** El ticket decía "Para dos" sin sabores ni tamaños | Pedidos mal hechos | El resumen, el ticket del cliente y la comanda de cocina listan lo que trae cada combo ("2 Agua fresca · Limón") |
| 3 | **Un PIN de más de 4 dígitos dejaba el kiosco sin poder cobrar con tarjeta** (el editor aceptaba de 4 a 8) | Kiosco inútil para cobrar con tarjeta | El teclado y el panel se adaptan al largo del PIN |
| 4 | **La memoria del equipo se llenaba en ~1 mes** con unos 300 pedidos diarios, y a partir de ahí los pedidos ya no se guardaban, sin avisar | Se pierden ventas y métricas | Se quedan los últimos 120 días; si aun así no cabe, se sueltan los más antiguos |
| 5 | **PIN 1234 público y sin límite de intentos** | Cualquiera podía marcar como "pagado" un pedido no pagado | Bloqueo de 30 s tras 3 intentos fallidos (a prueba incluso de toques por código), aviso en el panel mientras siga siendo 1234, y PIN del dueño separado del PIN del personal |
| 6 | **Un doble toque en "Efectivo" podía crear dos pedidos** | Turnos y ventas duplicados | Un solo pedido por compra |

## 2. Fallas medias

| # | Qué pasaba | Arreglo |
|---|---|---|
| 7 | Con varios combos, solo se consideraba el primero | Se elige el que más cubre lo que lleva el cliente |
| 8 | Si lo suelto costaba **más** que el combo, no se decía nada | Ahora ofrece "Cámbialo a Combo Antojo y ahorra $13". Le conviene al cliente y genera confianza; se apaga con `ofrecerAhorro: false` |
| 9 | En "¿Lo quieres en combo?", "así como va" mostraba el precio de 1 aunque llevara 2 | Muestra el total real ($106 por 2 tacos) |
| 10 | Un combo elegido del menú no dejaba escoger el sabor del agua | La ficha del combo muestra lo que trae y deja elegir el sabor |
| 11 | El editor mostraba "[object Object]" en las cantidades de los combos con tamaño | Corregido, y además ya se puede elegir el tamaño o la carne de cada cosa del combo |
| 12 | El editor borraba al guardar los textos y la foto propios de la sugerencia de extra (ej. "Hazlo diablo") | Se respetan |
| 13 | Si el menú de un restaurante no existía, el kiosco se quedaba en blanco | Regresa solo al de fábrica |
| 14 | Con internet lento (no caído), el kiosco esperaba la red sin límite | A los 4 s usa lo guardado |
| 15 | Se ofrecía un acompañamiento caro a pedidos chicos (frijoles de $73 a quien pidió $39) | Solo se ofrece si no cuesta más que lo que ya lleva (mínimo $60) |
| 16 | Al regresar de un producto, la lista volvía hasta arriba | Conserva dónde iba |
| 17 | Los extras gratis decían "+$0" | Dicen "sin costo" |
| 18 | El panel insertaba nombres de productos sin protegerlos | Se protegen (evita que un nombre raro rompa el panel) |

## 3. El algoritmo de ventas, mejorado

1. **Aprende de cada kiosco.** Registra cuántas veces se muestra cada sugerencia y cuántas veces la aceptan, y las ordena por **precio × probabilidad de que la acepten**. Para no castigar una sugerencia nueva, cada una arranca con una probabilidad base del 33%.
2. **El mejor combo** para lo que lleva el cliente, sin bajarle nunca la calidad.
3. **Ahorro honesto** cuando lo suelto cuesta más que el combo.
4. **Etiqueta "Más pedido" automática:** sale sola en lo más vendido de cada categoría (mínimo 5 ventas en 30 días).
5. **Mensaje del regalo según qué tan cerca está:** con el pedido vacío dice "regalo en pedidos desde $160"; a menos de 40% del monto dice "¡Ya casi! Te faltan $X". Es el efecto de "meta cercana": la gente se esfuerza más cuando ya casi llega.

## 4. Lo que ve el cliente, mejorado

- Aviso de "Agregado: …" al agregar cada cosa: confirma que va bien, como recomienda Acrelec.
- La ficha del combo dice lo que trae y deja elegir el sabor.
- El resumen muestra lo que trae cada combo.
- "Cambiado" y "Ahorra $X" en las sugerencias de ahorro.

## 5. Panel del dueño, mejorado

- Cuánto hay **por cobrar en barra** (pedidos en efectivo).
- **Ventas por hora**, para saber cuándo hay más gente.
- **Qué sugerencias funcionan**: vistas, aceptadas y porcentaje.
- Porcentaje de pedidos para llevar.
- Aviso mientras el PIN siga siendo el de fábrica.
- El CSV incluye tamaños, lo que trae cada combo y los regalos.

## 6. Pendiente (no se pudo resolver en el código o conviene hacerlo con el kiosco en la mano)

1. ~~**Cobro con tarjeta integrado (Mercado Pago Point).**~~ **Hecho el 2-dic-2026**, ver [COBRO-AUTOMATICO.md](COBRO-AUTOMATICO.md). Falta probarlo con la terminal física y la cuenta del restaurante.
2. **Los pedidos viven en un solo equipo.** Para ver el panel desde el celular del dueño, o tener varios kioscos, hay que conectar una base en la nube (Supabase).
3. **El PIN está escrito en el archivo del menú,** que es público. Con el PIN del dueño separado y el bloqueo, el riesgo baja, pero la solución completa es la nube del punto 2.
4. **Inglés.** Útil en zonas turísticas de Morelia.
5. **Combos con 2 bebidas de distinto sabor** (una de jamaica y otra de limón): hoy se elige un sabor para las dos.
6. **Probar el instalador de Windows en el mini PC real** el jueves.

## 7. Cómo correr las pruebas

```
node pruebas/motor.test.js
```
Las del navegador están en `pruebas/navegador/`. Necesitan Chrome con `--remote-debugging-port=9334` y el kiosco servido en `localhost:4392`.
