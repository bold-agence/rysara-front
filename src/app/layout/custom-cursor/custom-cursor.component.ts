import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { BodyClassService } from '../../core/platform/body-class.service';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';
import { ScrollEventsService } from '../../core/scroll/scroll-events.service';

/** État du curseur : rien, sur un lien, ou avec une étiquette (Agrandir, Voir, Glisser). */
type CursorState = '' | 'is-link' | 'is-label';

/** L'anneau rejoint le point avec ce facteur à chaque image (valeur du template). */
const FOLLOW_FACTOR = 0.28;

/**
 * Curseur personnalisé : un point qui suit la souris exactement, un anneau qui le rejoint en douceur
 * et une pastille pour les étiquettes. Seulement avec une souris précise, jamais si le visiteur
 * demande moins d'animations ; rien n'est rendu côté serveur.
 * Trois racines, comme le template (`.cur`, `.cur-lbl`, `.cur-dot`).
 */
@Component({
  selector: 'ry-custom-cursor',
  templateUrl: './custom-cursor.component.html',
  styleUrl: './custom-cursor.component.css',
})
export class CustomCursorComponent {
  protected readonly enabled = signal(false);
  protected readonly label = signal('');
  private readonly state = signal<CursorState>('');
  private readonly down = signal(false);
  private readonly off = signal(false);
  /** Classes communes aux trois éléments (`is-link`, `is-label`, `is-down`, `is-off`). */
  protected readonly stateClasses = computed(() =>
    [this.state(), this.down() ? 'is-down' : '', this.off() ? 'is-off' : '']
      .filter(Boolean)
      .join(' '),
  );

  private readonly ring = viewChild<ElementRef<HTMLElement>>('ring');
  private readonly badge = viewChild<ElementRef<HTMLElement>>('badge');
  private readonly dot = viewChild<ElementRef<HTMLElement>>('dot');

  private readonly labels = {
    zoom: $localize`:@@layout.cursor.zoom:Agrandir`,
    drag: $localize`:@@layout.cursor.drag:Glisser`,
    view: $localize`:@@layout.cursor.view:Voir`,
  };

  private readonly bodyClass = inject(BodyClassService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly scrollEvents = inject(ScrollEventsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private mouseX = 0;
  private mouseY = 0;
  private ringX = 0;
  private ringY = 0;
  private active = false;
  private frame = 0;

  constructor() {
    afterNextRender(() => {
      if (!this.motion.finePointer || this.motion.reducedMotion) {
        return;
      }
      this.enabled.set(true);
      this.listen();
    });
  }

  private listen(): void {
    const onMove = (event: PointerEvent) => this.onPointerMove(event);
    const onOver = (event: MouseEvent) => this.pick(event.target);
    const onOut = (event: MouseEvent) => {
      if (!event.relatedTarget) {
        this.setActive(false);
      }
    };
    const onBlur = () => this.setActive(false);
    const onDown = () => this.down.set(true);
    const onUp = () => this.down.set(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseover', onOver, { passive: true });
    document.addEventListener('mouseout', onOut);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    // Au défilement, l'élément sous la souris change sans mouvement : on le relit.
    this.scrollEvents.listen(() => {
      if (this.active) {
        this.pick(document.elementFromPoint(this.mouseX, this.mouseY));
      }
    }, this.destroyRef);

    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(this.frame);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      this.setActive(false);
    });
  }

  private onPointerMove(event: PointerEvent): void {
    if (event.pointerType && event.pointerType !== 'mouse') {
      return;
    }
    this.mouseX = event.clientX;
    this.mouseY = event.clientY;
    this.translate(this.dot(), this.mouseX, this.mouseY);
    if (!this.active) {
      this.ringX = this.mouseX;
      this.ringY = this.mouseY;
      this.translate(this.ring(), this.ringX, this.ringY);
      this.translate(this.badge(), this.ringX, this.ringY);
      this.setActive(true);
      this.pick(event.target);
    }
    if (!this.frame) {
      this.frame = requestAnimationFrame(() => this.tick());
    }
  }

  /** L'anneau et la pastille rejoignent le point ; la boucle s'arrête quand ils l'ont rejoint. */
  private tick(): void {
    this.ringX += (this.mouseX - this.ringX) * FOLLOW_FACTOR;
    this.ringY += (this.mouseY - this.ringY) * FOLLOW_FACTOR;
    if (Math.abs(this.mouseX - this.ringX) < 0.1 && Math.abs(this.mouseY - this.ringY) < 0.1) {
      this.ringX = this.mouseX;
      this.ringY = this.mouseY;
    }
    this.translate(this.ring(), this.ringX, this.ringY);
    this.translate(this.badge(), this.ringX, this.ringY);
    this.frame =
      this.ringX !== this.mouseX || this.ringY !== this.mouseY
        ? requestAnimationFrame(() => this.tick())
        : 0;
  }

  /** Lit l'élément survolé : champ (curseur masqué), étiquette, lien ou rien. */
  private pick(target: EventTarget | null): void {
    if (!(target instanceof Element) || this.host.contains(target)) {
      return;
    }
    const off = !!target.closest('input, textarea, select, iframe');
    this.off.set(off);
    if (off) {
      return;
    }
    let label = '';
    if (target.closest('[data-lb]')) {
      label = this.labels.zoom;
    } else if (target.closest('.card, .rcard__media, .studio__media')) {
      label = this.labels.view;
    } else if (target.closest('.hscroll, .track') && !target.closest('a, button')) {
      label = this.labels.drag;
    }
    if (label) {
      this.label.set(label);
      this.state.set('is-label');
    } else {
      this.state.set(
        target.closest('a, button, summary, label, [role=tab], [data-open-book]') ? 'is-link' : '',
      );
    }
  }

  private setActive(active: boolean): void {
    this.active = active;
    this.bodyClass.toggle('has-cur', active);
  }

  private translate(element: ElementRef<HTMLElement> | undefined, x: number, y: number): void {
    if (element) {
      element.nativeElement.style.transform = `translate3d(${x}px,${y}px,0)`;
    }
  }
}
