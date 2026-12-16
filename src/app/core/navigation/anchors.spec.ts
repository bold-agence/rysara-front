import { ARRIVAL_FOCUS_ATTRIBUTE, CONTACT_FORM_ANCHOR, arrivalField } from './anchors';

describe('anchors', () => {
  afterEach(() => document.body.replaceChildren());

  function mount(html: string): void {
    document.body.innerHTML = html;
  }

  it('names the form anchor the same in French and English', () => {
    expect(CONTACT_FORM_ANCHOR).toBe('formulaire');
  });

  it('gives the first field a visitor can fill, skipping the trap, hidden and disabled fields', () => {
    mount(`
      <div id="formulaire" ${ARRIVAL_FOCUS_ATTRIBUTE}>
        <input id="trap" tabindex="-1" aria-hidden="true" />
        <input id="hidden" type="hidden" />
        <input id="off" disabled />
        <input id="name" />
        <input id="mail" />
      </div>`);
    expect(arrivalField('formulaire')?.id).toBe('name');
  });

  it('gives nothing for an anchor that does not ask for it, an unknown anchor or no anchor', () => {
    mount('<section id="histoire"><input id="field" /></section>');
    expect(arrivalField('histoire')).toBeNull();
    expect(arrivalField('inconnue')).toBeNull();
    expect(arrivalField(null)).toBeNull();
    mount(`<div id="vide" ${ARRIVAL_FOCUS_ATTRIBUTE}><p>Texte</p></div>`);
    expect(arrivalField('vide')).toBeNull();
  });
});
