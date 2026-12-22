import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MasterService } from '../../master.service';
import { SnackBarServiceService } from '../../snack-bar-service.service';

/** Shows text with every "@handle" as a link to that person's profile. */
@Component({
  selector: 'app-mention-text',
  standalone: true,
  imports: [CommonModule],
  template: `<ng-container *ngFor="let part of parts"><button *ngIf="part.handle; else plain" type="button" class="mention" (click)="open(part.handle)">{{ part.text }}</button><ng-template #plain>{{ part.text }}</ng-template></ng-container>`,
  styles: [`
    .mention { display: inline; padding: 0; border: none; background: none; font: inherit; font-weight: 700; color: #5f890c; }
    .mention:hover { text-decoration: underline; }
    :host-context([data-theme='dark']) .mention { color: #9fd12b; }
  `],
})
export class MentionTextComponent {
  private masterService = inject(MasterService);
  private router = inject(Router);
  private snackBar = inject(SnackBarServiceService);

  parts: { text: string; handle?: string }[] = [];

  @Input() set text(value: string | null | undefined) {
    // Same rule as Mentions.cs in the API
    this.parts = (value || '')
      .split(/((?<![\w@.])@\w{3,50})/)
      .filter(Boolean)
      .map(text => (/^@\w{3,50}$/.test(text) ? { text, handle: text.slice(1) } : { text }));
  }

  open(handle: string) {
    this.masterService.getUserIdByHandle(handle).subscribe({
      next: ({ id }) => this.router.navigate(['/profile', id]),
      error: err => this.snackBar.showError(
        err.status === 404 ? `No member is called @${handle}` : err.status === 401 ? 'Log in to view profiles' : 'Could not open this profile'
      ),
    });
  }
}
