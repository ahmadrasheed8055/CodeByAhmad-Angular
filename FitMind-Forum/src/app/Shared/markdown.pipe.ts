import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'markdown',
  standalone: true
})
export class MarkdownPipe implements PipeTransform {
  transform(value: string): string {
    if (!value) return '';

    let html = value;

    // Convert headings (e.g., ### Heading)
    html = html.replace(/^### (.*$)/gim, '<strong>$1</strong><br>');
    html = html.replace(/^## (.*$)/gim, '<strong>$1</strong><br>');
    html = html.replace(/^# (.*$)/gim, '<strong>$1</strong><br>');

    // Convert bold text (e.g., **text**)
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Convert italic text (e.g., *text*)
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // Convert horizontal rules (e.g., ---)
    html = html.replace(/^---$/gim, '<hr class="my-2" style="opacity: 0.2;">');

    // Convert list items (e.g., * item or - item)
    html = html.replace(/^\* (.*$)/gim, '<li class="ml-3">$1</li>');
    html = html.replace(/^- (.*$)/gim, '<li class="ml-3">$1</li>');

    // Convert links: [text](url)
    html = html.replace(/\[(.*?)\]\((https?:\/\/[^\s\)]+)\)/gi, (match, text, url) => {
      if (url.includes('wa.me') || url.includes('whatsapp.com')) {
        return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="chat-inline-wa-link"><i class="bi bi-whatsapp"></i> ${text}</a>`;
      }
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="chat-inline-link">${text} <i class="bi bi-box-arrow-up-right"></i></a>`;
    });

    // Wrap multiple <li> into <ul>
    html = html.replace(/(<li.*?>.*?<\/li>(\s*<li.*?>.*?<\/li>)*)/gim, '<ul class="chat-md-list">$1</ul>');

    // Convert newlines to breaks, ignoring those right after HTML block tags to avoid double spacing
    html = html.replace(/\n(?!<ul|<li|<\/ul|<\/li|<hr|<strong|<div|<p)/g, '<br>');

    return html;
  }
}

