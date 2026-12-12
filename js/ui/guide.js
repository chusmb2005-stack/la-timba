// La chuleta: lo que se consulta en mitad de una partida, en el móvil de cada uno.
import { $, esc, sheet, toast } from './dom.js';
import { cardsHTML, icons } from './art.js';
import { createPicker, repaint } from './picker.js';
import { term } from './terms.js';
import { RANKING } from './rules.js';
import { tabBar } from './nav.js';
import { myHand } from '../core/myhand.js';
import { CATEGORIES } from '../core/evaluator.js';

const FAQ = [
  ['¿Tengo que usar mis dos cartas?', 'No. Tu jugada son las mejores cinco de las siete: puedes usar las dos, una o ninguna.'],
  ['¿Algún palo vale más?', 'No. Si las cinco cartas valen lo mismo, se reparte el bote.'],
  ['¿Puede una escalera dar la vuelta?', 'No. A-2-3-4-5 y 10-J-Q-K-A valen, Q-K-A-2-3 no.'],
  ['¿Cuántas veces se puede subir?', 'Las que se quiera, mientras queden fichas.'],
  ['¿Puedo pasar y luego subir?', 'Sí. Si pasas y alguien apuesta, puedes igualar, subir o retirarte.'],
  ['Alguien ha jugado sin ser su turno', 'Se espera. Si hasta su turno nadie cambia la apuesta, lo que dijo vale. Si alguien sube, puede decidir otra vez.'],
  ['He puesto fichas y quiero añadir más', 'No se puede. Di «subo a tanto» antes de mover las fichas, o ponlas todas de una vez.'],
  ['He puesto una ficha grande sin decir nada', 'Cuenta como igualar. Para subir hay que decirlo antes.'],
  ['Se ha visto una carta al repartir', 'Se termina de repartir, esa persona recibe otra y la carta vista se usa como quemada. Si se ven dos, se reparte de nuevo.'],
  ['¿Quién enseña primero al final?', 'Quien hizo la última apuesta del river. Si nadie apostó, el primero a la izquierda del botón.'],
  ['Me he retirado, ¿puedo opinar?', 'Mejor no: ni comentar ni enseñar tus cartas hasta que acabe la mano.'],
  ['Me he quedado sin fichas', 'Si lo habéis acordado, se recompra. En la app: menú de la mesa, «Recompra».'],
];

function openMyHand() {
  const picker = createPicker([{ title: 'Tus cartas', size: 2 }, { title: 'En la mesa', size: 5 }]);
  const { body } = sheet('¿Qué tengo?', '');

  function paint() {
    const [hole, board] = picker.values;
    const hand = myHand(hole, board);
    const result = !hand
      ? '<p class="ayuda">Pon tus dos cartas y, según salgan, las del centro.</p>'
      : `<p class="jugada"><strong>${hand.name}</strong></p>
        <p class="ayuda">Puesto ${CATEGORIES.length - hand.category + 1} de 10 en el ranking de manos.</p>
        ${hand.next.length ? `<p>Con la siguiente carta podrías ligar:</p><ul>${hand.next.map((n) =>
          `<li>${n.name}: te valen ${n.outs} ${n.outs === 1 ? 'carta' : 'cartas'}</li>`).join('')}</ul>` : ''}`;
    body.innerHTML = `${picker.slotsHTML()}
      <div class="resultado-mio" role="status">${result}</div>
      <button type="button" class="boton secundario" data-clear>Borrar y empezar otra mano</button>
      ${picker.complete ? '' : picker.selectorHTML()}`;
  }

  body.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-clear')) picker.clear();
    else if (!picker.click(t)) return;
    repaint(body, t, paint);
  });
  paint();
}

async function share() {
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) await navigator.share({ title: 'La Timba', text: 'La chuleta para la partida', url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Enlace copiado');
    }
  } catch (error) {
    if (error.name !== 'AbortError') toast(`Pásales este enlace: ${url}`, 8000);
  }
}

export function renderGuide(root, ctx, { back } = {}) {
  root.innerHTML = `
    <div class="pantalla chuleta con-pestanas">
      <header class="cabecera">
        ${back ? `<button type="button" class="icono" data-back aria-label="Volver a la mesa">${icons.back}</button>` : ''}
        <h1>La Timba</h1>
        <button type="button" class="boton secundario compartir" data-share>Compartir</button>
      </header>
      <button type="button" class="boton grande" data-mine>¿Qué tengo?</button>
      <nav class="saltos" aria-label="Ir a">
        ${[['manos', 'Manos'], ['ronda', 'La ronda'], ['turno', 'Tu turno'], ['dudas', 'Dudas']]
          .map(([id, label]) => `<button type="button" class="eleccion" data-jump="${id}">${label}</button>`).join('')}
      </nav>

      <section id="manos">
        <h2>Qué mano gana a cuál</h2>
        <p class="ayuda">De la mejor a la peor. Toca una para ver la explicación.</p>
        <ol class="ranking">${RANKING.map(([name, cards, why]) => `
          <li><details><summary><strong>${name}</strong><span class="mini">${cardsHTML(cards)}</span></summary><p>${why}</p></details></li>`).join('')}</ol>
      </section>

      <section id="ronda">
        <h2>El orden de una mano</h2>
        <ol class="ronda">
          <li><strong>Ciegas.</strong> Los dos a la izquierda del ${term('boton', 'botón')} ponen la ${term('ciegapequena', 'pequeña')} y la ${term('ciegagrande', 'grande')}.</li>
          <li><strong>${term('preflop', 'Preflop')}.</strong> Dos cartas a cada uno. Empieza el de la izquierda de la ciega grande.</li>
          <li><strong>${term('flop', 'Flop')}.</strong> Se quema una y salen tres. Desde aquí empieza el primero a la izquierda del botón.</li>
          <li><strong>${term('turn', 'Turn')}.</strong> Se quema una y sale la cuarta.</li>
          <li><strong>${term('river', 'River')}.</strong> Se quema una y sale la quinta.</li>
          <li><strong>${term('showdown', 'Showdown')}.</strong> Se enseñan las cartas y gana la mejor jugada.</li>
        </ol>
        <button type="button" class="boton secundario" data-turns>Ver cómo pasa el turno, animado</button>
      </section>

      <section id="turno">
        <h2>Qué puedes hacer en tu turno</h2>
        <table class="opciones">
          <tr><th scope="row">Si nadie ha apostado</th><td>${term('pasar', 'Pasar')} o ${term('apostar', 'apostar')}</td></tr>
          <tr><th scope="row">Si han apostado</th><td>${term('retirarse', 'Retirarte')}, ${term('igualar', 'igualar')} o ${term('subir', 'subir')}</td></tr>
          <tr><th scope="row">En cualquier momento</th><td>${term('allin', 'All-in')}</td></tr>
          <tr><th scope="row">Subida mínima</th><td>Tanto como la última apuesta o subida. Si apuestan 40, al menos hasta 80.</td></tr>
        </table>
      </section>

      <section id="dudas">
        <h2>Dudas rápidas</h2>
        <div class="dudas">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
      </section>
    </div>
    ${tabBar('guide')}`;

  $('.pantalla', root).addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-mine')) openMyHand();
    else if (t.hasAttribute('data-share')) share();
    else if (t.hasAttribute('data-turns')) ctx.go('learn', { tab: 'turnos' });
    else if (t.hasAttribute('data-back')) ctx.go(back);
    else if (t.dataset.jump) $(`#${t.dataset.jump}`, root).scrollIntoView({ behavior: 'smooth' });
  });
}
