// Compila el programa del Arduino en la computadora con un Arduino de mentira y le mete
// trenes de pulsos como los del billetero y el monedero.
//   clang++ -std=c++17 -I pruebas/arduino pruebas/arduino/simular.cpp -o /tmp/kef && /tmp/kef
#include "Arduino.h"
#include <cstdio>
#include <vector>
#include <functional>

unsigned long reloj = 0;
unsigned long millis() { return reloj; }
int nivel[20]; void (*isr[2])() = { nullptr, nullptr };
void pinMode(int, int) {}
void digitalWrite(int p, int v) { nivel[p] = v; }
int digitalPinToInterrupt(int p) { return p - 2; }
void attachInterrupt(int n, void (*f)(), int) { isr[n] = f; }
void noInterrupts() {} void interrupts() {}
FakeSerial Serial;

#include "../../cobro/arduino/kioskito-efectivo/kioskito-efectivo.ino"

int ok = 0, mal = 0;
void prueba(const char *n, bool c) { c ? ok++ : mal++; printf("  %s %s\n", c ? "OK " : "MAL", n); }
void avanza(unsigned long ms) { for (unsigned long i = 0; i < ms; i++) { reloj++; loop(); } }
// tren de pulsos: n pulsos de "ancho" ms con "pausa" ms entre ellos, en el pin (2 = moneda, 3 = billete)
void tren(int pin, int n, int ancho, int pausa) { for (int i = 0; i < n; i++) { isr[pin - 2](); avanza(ancho + pausa); } }
std::string salida() { std::string s = Serial.out; Serial.out.clear(); return s; }

int main() {
  setup();
  prueba("saluda al prender", salida() == "HOLA KIOSKITO 1\n");
  prueba("al prender NO acepta (relevadores apagados)", nivel[4] == HIGH && nivel[5] == HIGH);
  Serial.manda("E\n"); avanza(5);
  prueba("con E acepta", nivel[4] == LOW && nivel[5] == LOW);
  Serial.manda("?\n"); avanza(5); prueba("? responde OK E", salida() == "OK E\n");

  tren(3, 10, 50, 50); avanza(600); prueba("billete de $100 (10 pulsos)", salida() == "B100\n");
  tren(3, 2, 50, 50); avanza(600); prueba("billete de $20 (2 pulsos)", salida() == "B20\n");
  tren(3, 50, 50, 50); avanza(600); prueba("billete de $500 (50 pulsos)", salida() == "B500\n");
  tren(2, 5, 30, 70); avanza(400); prueba("moneda de $5", salida() == "M5\n");
  tren(2, 1, 30, 70); avanza(400); prueba("moneda de $1", salida() == "M1\n");
  tren(2, 10, 30, 70); avanza(400); prueba("moneda de $10", salida() == "M10\n");
  // dos monedas seguidas, con un silencio normal entre ellas
  tren(2, 2, 30, 70); avanza(300); tren(2, 5, 30, 70); avanza(400);
  prueba("dos monedas seguidas: $2 y $5", salida() == "M2\nM5\n");
  // rebote: un pulso doble pegado no cuenta dos veces
  isr[0](); reloj += 3; isr[0](); avanza(400); prueba("rebote de 3 ms no cuenta doble", salida() == "M1\n");
  // moneda y billete al mismo tiempo
  isr[0](); isr[1](); avanza(100); isr[1](); avanza(600);
  std::string s = salida(); prueba("moneda y billete a la vez se cuentan aparte", s.find("M1\n") != std::string::npos && s.find("B20\n") != std::string::npos);
  Serial.manda("D\n"); avanza(5); prueba("con D deja de aceptar", nivel[4] == HIGH && nivel[5] == HIGH);
  Serial.manda("basura-larga-sin-fin\n?\n"); avanza(5); prueba("ignora comandos raros", salida() == "OK D\n");
  printf("\nArduino: %d bien, %d mal.\n", ok, mal);
  return mal ? 1 : 0;
}
