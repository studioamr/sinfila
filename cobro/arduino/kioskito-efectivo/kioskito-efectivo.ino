// Kioskito · efectivo
// Arduino Nano/Uno entre el billetero, el monedero y el mini PC del kiosco.
//
// Los aceptadores en "modo pulsos" avisan cada pieza con un tren de pulsos:
//   billetero: 1 pulso = $10   ($20 = 2 pulsos, $50 = 5, $100 = 10, $200 = 20, $500 = 50)
//   monedero:  1 pulso = $1    ($1 = 1, $2 = 2, $5 = 5, $10 = 10)
// Así se programan en el billetero (dip switches / tarjeta de configuración) y en el monedero
// CH-926 (modo de aprendizaje). Si se programan distinto, cambia VALOR_PULSO_* abajo.
//
// Por USB (9600 baudios) manda una línea por pieza:   B100   M5
// y obedece:   E = aceptar   D = no aceptar   ? = responde OK
//
// Conexiones (ver docs/EFECTIVO.md):
//   D2  ← señal "COIN" del monedero          (con la tierra común)
//   D3  ← señal de pulsos del billetero      (con la tierra común)
//   D4  → relevador que da 12 V al monedero  (sin pedido, el monedero está apagado y rechaza)
//   D5  → "inhibit" del billetero, o relevador de su alimentación
//   LED de la placa: encendido = aceptando

const byte PIN_MONEDA = 2, PIN_BILLETE = 3, PIN_MONEDERO = 4, PIN_BILLETERO = 5;
const int VALOR_PULSO_MONEDA = 1, VALOR_PULSO_BILLETE = 10;
const unsigned long FIN_MONEDA_MS = 220, FIN_BILLETE_MS = 450; // silencio que marca el fin de una pieza
const unsigned long REBOTE_MS = 12;                            // pulsos más cortos se ignoran
// nivel que ENCIENDE cada salida (la mayoría de los módulos de relevador se activan con LOW)
const byte ENCENDER_MONEDERO = LOW, ENCENDER_BILLETERO = LOW;

volatile unsigned int pulsosMoneda = 0, pulsosBillete = 0;
volatile unsigned long ultimoMoneda = 0, ultimoBillete = 0;
bool aceptando = false;
String entrada = "";

void alPulsoMoneda()  { unsigned long t = millis(); if (pulsosMoneda == 0 || t - ultimoMoneda >= REBOTE_MS) { pulsosMoneda++;  ultimoMoneda  = t; } }
void alPulsoBillete() { unsigned long t = millis(); if (pulsosBillete == 0 || t - ultimoBillete >= REBOTE_MS) { pulsosBillete++; ultimoBillete = t; } }

void aceptar(bool si) {
  aceptando = si;
  digitalWrite(PIN_MONEDERO,  si ? ENCENDER_MONEDERO  : !ENCENDER_MONEDERO);
  digitalWrite(PIN_BILLETERO, si ? ENCENDER_BILLETERO : !ENCENDER_BILLETERO);
  digitalWrite(LED_BUILTIN, si ? HIGH : LOW);
}

void setup() {
  pinMode(PIN_MONEDA, INPUT_PULLUP);
  pinMode(PIN_BILLETE, INPUT_PULLUP);
  pinMode(PIN_MONEDERO, OUTPUT);
  pinMode(PIN_BILLETERO, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  aceptar(false); // al prender no entra nada hasta que el kiosco lo pida
  attachInterrupt(digitalPinToInterrupt(PIN_MONEDA), alPulsoMoneda, FALLING);
  attachInterrupt(digitalPinToInterrupt(PIN_BILLETE), alPulsoBillete, FALLING);
  Serial.begin(9600);
  Serial.println("HOLA KIOSKITO 1");
}

// cuando un tren de pulsos termina, manda la pieza
void revisar(volatile unsigned int &pulsos, volatile unsigned long &ultimo, unsigned long fin, char letra, int valor) {
  noInterrupts();
  unsigned int n = pulsos; unsigned long t = ultimo;
  bool termino = n > 0 && millis() - t > fin;
  if (termino) pulsos = 0;
  interrupts();
  if (termino) { Serial.print(letra); Serial.println(n * valor); }
}

void loop() {
  revisar(pulsosMoneda, ultimoMoneda, FIN_MONEDA_MS, 'M', VALOR_PULSO_MONEDA);
  revisar(pulsosBillete, ultimoBillete, FIN_BILLETE_MS, 'B', VALOR_PULSO_BILLETE);
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      entrada.trim();
      if (entrada == "E") aceptar(true);
      else if (entrada == "D") aceptar(false);
      else if (entrada == "?") Serial.println(aceptando ? "OK E" : "OK D");
      entrada = "";
    } else if (entrada.length() < 8) entrada += c;
  }
}
