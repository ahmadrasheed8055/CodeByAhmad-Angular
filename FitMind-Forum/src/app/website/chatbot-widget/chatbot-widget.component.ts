import { Component, ElementRef, ViewChild, AfterViewChecked, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { ChatbotService, ChatMessage, RecommendedTrainer } from '../../Shared/chatbot.service';
import { MarkdownPipe } from '../../Shared/markdown.pipe';
import { AuthService } from '../../Shared/auth.service';
import { getTrainerAvatar } from '../../Shared/trainer-avatars';

@Component({
  selector: 'app-chatbot-widget',
  standalone: true,
  imports: [CommonModule, FormsModule, MarkdownPipe, RouterModule],
  templateUrl: './chatbot-widget.component.html',
  styleUrl: './chatbot-widget.component.css'
})
export class ChatbotWidgetComponent implements OnInit, OnDestroy, AfterViewChecked {
  isOpen: boolean = false;
  isExpanded: boolean = true;
  isTyping: boolean = false;
  userMessage: string = '';
  hasUnread: boolean = true;
  showInfoNotice: boolean = false;
  copiedMessageId: string | null = null;
  sharedMessageId: string | null = null;
  private shouldScrollToBottom: boolean = false;
  private chatSub?: Subscription;
  
  selectedFile: { base64: string, mimeType: string, previewUrl: string, fileName: string } | null = null;

  private authService = inject(AuthService);
  private chatbotService = inject(ChatbotService);

  ngOnInit() {
    this.chatSub = this.chatbotService.toggleChat$.subscribe((open) => {
      if (typeof open === 'boolean') {
        this.isOpen = open;
      } else {
        this.isOpen = !this.isOpen;
      }
      if (this.isOpen) {
        this.hasUnread = false;
        this.shouldScrollToBottom = true;
      }
    });
  }

  ngOnDestroy() {
    this.chatSub?.unsubscribe();
  }

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  get placeholderText(): string {
    if (this.isLoggedIn) return 'Type message or attach image...';
    return 'Type a message... (Log in to attach files)';
  }

  toggleInfoNotice() {
    this.showInfoNotice = !this.showInfoNotice;
  }

  messages: ChatMessage[] = [
    {
      id: '1',
      sender: 'bot',
      text: "👋 Hi there! I'm your FitMind AI Assistant. How can I help you with your fitness goals or community questions today?",
      timestamp: new Date()
    }
  ];

  quickPrompts: string[] = [
    '🏋️ Workout Advice',
    '🥗 Diet & Nutrition',
    '❓ How to create a Poll?',
    '💡 Community Guidelines'
  ];

  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;

  ngAfterViewChecked() {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  toggleChat() {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.hasUnread = false;
      this.shouldScrollToBottom = true;
    }
  }

  toggleExpand() {
    this.isExpanded = !this.isExpanded;

    this.shouldScrollToBottom = true;
  }

  closeChat() {
    this.isOpen = false;
  }

  onFileSelected(event: Event) {
    if (!this.isLoggedIn) return; // Disable file selection for guests

    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();

      reader.onload = () => {
        const dataUrl = reader.result as string;
        const parts = dataUrl.split(';base64,');
        const mimeType = parts[0].replace('data:', '');
        const base64 = parts[1];

        this.selectedFile = {
          base64: base64,
          mimeType: mimeType,
          previewUrl: mimeType.startsWith('image/') ? dataUrl : '',
          fileName: file.name
        };
      };

      reader.readAsDataURL(file);
      // Reset input value so same file can be selected again
      input.value = '';
    }
  }

  removeSelectedFile() {
    this.selectedFile = null;
  }

  sendQuickPrompt(promptText: string) {
    this.userMessage = promptText;
    this.sendMessage();
  }

  sendMessage() {
    const text = this.userMessage.trim();
    if (!text && !this.selectedFile) return;

    const fileBase64 = this.isLoggedIn ? this.selectedFile?.base64 : undefined;
    const fileMimeType = this.isLoggedIn ? this.selectedFile?.mimeType : undefined;
    const filePreview = this.isLoggedIn ? this.selectedFile?.previewUrl : undefined;
    const fileName = this.isLoggedIn ? this.selectedFile?.fileName : undefined;

    // Add user message
    this.messages.push({
      id: Date.now().toString(),
      sender: 'user',
      text: text || (fileName ? `[Attached: ${fileName}]` : ''),
      timestamp: new Date(),
      imagePreview: filePreview
    });

    this.userMessage = '';
    this.selectedFile = null;
    this.isTyping = true;
    this.shouldScrollToBottom = true;
    
    // Copy history excluding the latest message we just added
    const history = [...this.messages];
    history.pop();

    this.chatbotService.askChatbot(text, history, fileBase64, fileMimeType).subscribe({
      next: (res) => {
        this.isTyping = false;
        this.messages.push({
          id: Date.now().toString(),
          sender: 'bot',
          text: res.response,
          timestamp: new Date(),
          detectedIntent: res.detectedIntent,
          intentDisplayName: res.intentDisplayName,
          confidenceScore: res.confidenceScore,
          isSafetyAlert: res.isSafetyAlert,
          safetyWarning: res.safetyWarning,
          recommendedTrainers: res.recommendedTrainers
        });
        this.shouldScrollToBottom = true;
      },
      error: (err) => {
        this.isTyping = false;
        let errorMessage = 'Oops! I am having trouble connecting to the server. Please try again later.';
        if (err.status === 429) {
          errorMessage = '⚠️ Rate limit reached. Please wait a moment before asking again.';
        } else if (err.status === 413) {
          errorMessage = '⚠️ The attached image is too large. Please choose a smaller image.';
        } else if (err.status === 400 && typeof err.error === 'string' && err.error.length > 0 && err.error.length < 200) {
          errorMessage = `⚠️ ${err.error}`;
        } else if (err.error?.message && typeof err.error.message === 'string' && err.error.message.length < 200) {
          errorMessage = `⚠️ ${err.error.message}`;
        }
        this.messages.push({
          id: Date.now().toString(),
          sender: 'bot',
          text: errorMessage,
          timestamp: new Date(),
          isError: true
        });
        this.shouldScrollToBottom = true;
      }
    });
  }

  getAvatar(username?: string, id?: number): string {
    return getTrainerAvatar(username, id);
  }

  copyMessage(msg: ChatMessage) {
    if (!msg.text) return;
    navigator.clipboard.writeText(msg.text).then(() => {
      this.copiedMessageId = msg.id;
      setTimeout(() => {
        if (this.copiedMessageId === msg.id) {
          this.copiedMessageId = null;
        }
      }, 2000);
    }).catch(() => {});
  }

  shareMessage(msg: ChatMessage) {
    if (!msg.text) return;
    if (navigator.share) {
      navigator.share({
        title: 'FitMind AI Advice',
        text: msg.text
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(msg.text).then(() => {
        this.sharedMessageId = msg.id;
        setTimeout(() => {
          if (this.sharedMessageId === msg.id) {
            this.sharedMessageId = null;
          }
        }, 2000);
      }).catch(() => {});
    }
  }

  private scrollToBottom(): void {
    try {
      if (this.scrollContainer) {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      }
    } catch (err) {}
  }
}
