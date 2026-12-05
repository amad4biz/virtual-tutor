import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-owl-mascot',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <!-- Super Cape behind Owl -->
      @if (equippedItem() === 'super_cape') {
        <path d="M10 34L4 58L32 54L60 58L54 34Z" fill="#DC2626" stroke="#991B1B" stroke-width="2" />
      }

      <!-- Owl Body -->
      <circle cx="32" cy="36" r="22" fill="#1D4ED8" />
      <ellipse cx="32" cy="43" rx="13" ry="12" fill="#FEF3C7" />
      <path d="M12 19L22 23L15 29Z" fill="#1E40AF" />
      <path d="M52 19L42 23L49 29Z" fill="#1E40AF" />

      <!-- Eyes -->
      <circle cx="22" cy="29" r="8.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" />
      <circle cx="42" cy="29" r="8.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.4" />
      <circle cx="23" cy="29" r="3.8" fill="#0F172A" />
      <circle cx="41" cy="29" r="3.8" fill="#0F172A" />
      <circle cx="24.5" cy="27.5" r="1.3" fill="#FFFFFF" />
      <circle cx="42.5" cy="27.5" r="1.3" fill="#FFFFFF" />

      <!-- Beak -->
      <path d="M28 35L32 41L36 35H28Z" fill="#F59E0B" stroke="#92400E" stroke-width="1.5" />

      <!-- Accessories -->
      @if (equippedItem() === 'classic_cap') {
        <rect x="17" y="13" width="30" height="4.5" rx="2.2" fill="#0F172A" />
        <polygon points="32,6 50,13 32,18 14,13" fill="#1E293B" />
        <line x1="48" y1="13" x2="51" y2="21" stroke="#F59E0B" stroke-width="2" />
      }

      @if (equippedItem() === 'wizard_hat') {
        <ellipse cx="32" cy="16" rx="20" ry="4" fill="#312E81" />
        <polygon points="18,16 32,2 46,16" fill="#4338CA" stroke="#1E1B4B" stroke-width="1.8" />
        <circle cx="32" cy="10" r="2.2" fill="#FDE047" />
        <circle cx="26" cy="14" r="1.4" fill="#FDE047" />
        <circle cx="38" cy="14" r="1.4" fill="#FDE047" />
      }

      @if (equippedItem() === 'golden_crown') {
        <polygon
          points="18,17 21,6 27,13 32,4 37,13 43,6 46,17"
          fill="#FACC15"
          stroke="#A16207"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <circle cx="32" cy="13" r="2" fill="#DC2626" />
      }

      @if (equippedItem() === 'star_shades') {
        <rect x="13" y="23" width="17" height="11" rx="4" fill="#0F172A" stroke="#F59E0B" stroke-width="2" />
        <rect x="34" y="23" width="17" height="11" rx="4" fill="#0F172A" stroke="#F59E0B" stroke-width="2" />
        <line x1="30" y1="28" x2="34" y2="28" stroke="#F59E0B" stroke-width="2.5" />
        <circle cx="21" cy="28" r="2.2" fill="#FDE047" />
        <circle cx="42" cy="28" r="2.2" fill="#FDE047" />
      }

      @if (equippedItem() === 'astronaut_helmet') {
        <circle
          cx="32"
          cy="34"
          r="27"
          fill="rgba(186, 230, 253, 0.24)"
          stroke="#38BDF8"
          stroke-width="2.8"
        />
        <path d="M16 20C20 14 26 11 32 11" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
      }
    </svg>
  `,
})
export class OwlMascotComponent {
  readonly equippedItem = input<string>('classic_cap');
  readonly size = input<number>(38);
}
