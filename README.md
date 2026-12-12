# La Timba

Guía de Texas Hold'em para partidas con cartas y fichas de verdad. Cada uno la abre en
su móvil para consultar, aprender y practicar; si queréis, un móvil en el centro de la
mesa lleva las apuestas y los botes.

**Abrir:** https://chusmb2005-stack.github.io/la-timba/

En el móvil, «Añadir a pantalla de inicio» la instala y después funciona sin conexión.

## Qué tiene

- **Chuleta:** ranking de manos, orden de la ronda, dudas rápidas y «¿Qué tengo?».
- **Aprender:** cómo se juega paso a paso, turnos (mesa animada con el orden de cada ronda),
  montar la partida, consejos y glosario.
- **Practicar:** quiz de diez preguntas y comparador «¿qué mano gana?».
- **Mesa:** botón y ciegas, turnos, relojes, botes laterales, recompras, cambio de
  asientos, resumen de la partida y deshacer.

Sin cuentas ni dinero real. La partida se guarda solo en el navegador.

## Desarrollo

    node servir.mjs        # http://localhost:8123
    node --test            # pruebas de la lógica

En Windows vale con hacer doble clic en `Abrir La Timba.cmd`. Al cambiar archivos,
sube `VERSION` en `sw.js` para que los móviles cojan la versión nueva.

    js/core/   lógica sin interfaz: evaluador, apuestas, reloj, quiz, guardado
    js/ui/     pantallas y efectos
    css/       tokens y estilos
    tests/     pruebas automáticas

Tipografías Playfair Display y Source Sans 3, con licencia SIL Open Font License.
