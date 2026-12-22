import { Component, ElementRef, Input, OnDestroy, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { MasterService } from '../../master.service';
import { ImageSrcPipe } from '../../image-src';
import { Liker } from '../../../Model/Liker';

/** A like count that opens the list of people who liked the post or comment. */
@Component({
  selector: 'app-like-count',
  standalone: true,
  imports: [CommonModule, RouterModule, ImageSrcPipe],
  templateUrl: './like-count.component.html',
  styleUrl: './like-count.component.css',
})
export class LikeCountComponent implements OnDestroy {
  @Input({ required: true }) type!: 'post' | 'comment';
  @Input({ required: true }) targetId!: number;
  @Input() count: number | undefined = 0;
  /** Show "3 likes" (and nothing at zero) instead of just the number. */
  @Input() withLabel = false;

  // Native dialog: sits above every card and handles Escape and keyboard focus itself
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;

  private masterService = inject(MasterService);
  private request?: Subscription;

  isOpen = false;
  state: 'loading' | 'ready' | 'error' = 'loading';
  likers: Liker[] = [];

  open() {
    this.isOpen = true;
    this.dialog.nativeElement.showModal();
    this.load();
  }

  load() {
    this.state = 'loading';
    this.request?.unsubscribe();
    this.request = this.masterService.getLikers(this.type, this.targetId).subscribe({
      next: (likers) => {
        this.likers = likers || [];
        this.state = 'ready';
      },
      error: () => (this.state = 'error'),
    });
  }

  close() {
    this.dialog.nativeElement.close();
  }

  onClosed() {
    this.request?.unsubscribe();
    this.isOpen = false;
    this.likers = [];
  }

  onDialogClick(event: MouseEvent) {
    // The content fills the dialog, so a click on the dialog itself is a click outside
    if (event.target === this.dialog.nativeElement) this.close();
  }

  ngOnDestroy() {
    this.request?.unsubscribe();
  }
}
