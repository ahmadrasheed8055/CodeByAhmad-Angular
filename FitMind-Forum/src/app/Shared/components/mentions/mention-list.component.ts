import { Component, ElementRef, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, Subscription, catchError, debounceTime, of, switchMap } from 'rxjs';
import { MasterService } from '../../master.service';

/**
 * Suggests people while "@name" is typed in a textarea:
 *   <textarea #box formControlName="description"></textarea>
 *   <app-mention-list [field]="box"></app-mention-list>
 */
@Component({
  selector: 'app-mention-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div *ngIf="people.length" class="mention-list" role="listbox" aria-label="People to mention">
      <button *ngFor="let person of people; let i = index" type="button" role="option" class="mention-row"
              [class.active]="i === active" [attr.aria-selected]="i === active"
              (mousedown)="$event.preventDefault()" (mouseenter)="active = i" (click)="choose(person)">
        <img [src]="person.photo || '/img/avatar/default.png'" alt="">
        <span class="mention-name">{{ person.username }}</span>
        <span class="mention-handle">&#64;{{ person.uniqueName }}</span>
      </button>
    </div>`,
  styles: [`
    .mention-list { margin-top: 6px; padding: 4px; max-height: 280px; overflow-y: auto; border: 1px solid var(--border-color, #e5e4de); border-radius: 10px; background: var(--theme-white, #fff); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08); }
    .mention-row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 10px; border: none; border-radius: 7px; background: none; color: var(--text-color, #333); text-align: left; }
    .mention-row.active { background: var(--bg-icons-hover, #eee); }
    .mention-row img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
    .mention-name { font-weight: 700; white-space: nowrap; }
    .mention-handle { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--text-muted, #888); font-size: 0.85rem; }
  `],
})
export class MentionListComponent implements OnInit, OnDestroy {
  @Input({ required: true }) field!: HTMLTextAreaElement;

  private masterService = inject(MasterService);
  private host = inject(ElementRef<HTMLElement>);
  private terms = new Subject<string | null>();
  private sub?: Subscription;
  private listeners = new AbortController();

  people: any[] = [];
  active = 0;

  ngOnInit() {
    this.sub = this.terms.pipe(
      debounceTime(150),
      switchMap(term => term === null ? of([]) : this.masterService.getMentionSuggestions(term).pipe(catchError(() => of([]))))
    ).subscribe(people => {
      // the caret may have left the word while the request was running
      this.people = this.wordAtCaret() ? people : [];
      this.active = 0;
    });

    const options = { signal: this.listeners.signal };
    const refresh = () => this.refresh();
    this.field.addEventListener('input', refresh, options);
    this.field.addEventListener('click', refresh, options);
    this.field.addEventListener('keydown', event => this.onKey(event), options);
    this.field.addEventListener('blur', () => this.close(), options);
  }

  ngOnDestroy() {
    this.listeners.abort();
    this.sub?.unsubscribe();
  }

  /** The "@..." being typed just before the caret, if any. */
  private wordAtCaret(): RegExpMatchArray | null {
    return this.field.value.slice(0, this.field.selectionStart).match(/(?:^|[^\w@.])@(\w{0,50})$/);
  }

  private refresh() {
    const word = this.wordAtCaret();
    if (word) this.terms.next(word[1]);
    else this.close();
  }

  close() {
    this.people = [];
    this.terms.next(null);
  }

  private onKey(event: KeyboardEvent) {
    if (!this.people.length) return;
    const last = this.people.length - 1;
    if (event.key === 'ArrowDown') this.active = this.active === last ? 0 : this.active + 1;
    else if (event.key === 'ArrowUp') this.active = this.active === 0 ? last : this.active - 1;
    else if (event.key === 'Enter' || event.key === 'Tab') this.choose(this.people[this.active]);
    else if (event.key === 'Escape') this.close();
    else return;
    event.preventDefault();
    setTimeout(() => this.host.nativeElement.querySelector('.active')?.scrollIntoView({ block: 'nearest' }));
  }

  choose(person: any) {
    const word = this.wordAtCaret();
    if (!word) return this.close();
    const caret = this.field.selectionStart;
    const start = caret - word[1].length;
    this.field.focus();
    this.field.setRangeText(person.uniqueName + ' ', start, caret, 'end');
    this.close();
    // lets the form control pick up the new text
    this.field.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
