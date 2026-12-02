// Arduino de mentira para compilar kioskito-efectivo.ino en la computadora (ver simular.cpp)
#pragma once
#include <string>
#include <cstdint>
typedef uint8_t byte;
#define HIGH 1
#define LOW 0
#define INPUT_PULLUP 2
#define OUTPUT 1
#define FALLING 2
#define LED_BUILTIN 13
unsigned long millis();
void pinMode(int, int);
void digitalWrite(int, int);
int digitalPinToInterrupt(int);
void attachInterrupt(int, void (*)(), int);
void noInterrupts();
void interrupts();
struct String {
  std::string s;
  String(const char *c = "") : s(c) {}
  void trim() { size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n"); s = a == std::string::npos ? "" : s.substr(a, b - a + 1); }
  unsigned length() const { return s.size(); }
  String &operator+=(char c) { s += c; return *this; }
  bool operator==(const char *o) const { return s == o; }
  String &operator=(const char *o) { s = o; return *this; }
};
struct FakeSerial {
  std::string out, in;
  void begin(long) {}
  void print(char c) { out += c; }
  void print(const char *c) { out += c; }
  void println(const char *c) { out += c; out += '\n'; }
  void println(unsigned int n) { out += std::to_string(n); out += '\n'; }
  void println(int n) { out += std::to_string(n); out += '\n'; }
  int available() { return (int)in.size(); }
  char read() { char c = in[0]; in.erase(0, 1); return c; }
  void manda(const char *c) { in += c; }
};
extern FakeSerial Serial;
