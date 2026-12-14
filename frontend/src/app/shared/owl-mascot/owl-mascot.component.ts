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

      <!-- Diamond Champion Royal Cape behind Owl -->
      @if (equippedItem() === 'diamond_champion') {
        <path d="M9 32L3 59L32 54L61 59L55 32Z" fill="#7C3AED" stroke="#FACC15" stroke-width="2.2" />
      }

      <!-- Twin-Thruster Rocket Jetpack behind Owl -->
      @if (equippedItem() === 'rocket_jetpack') {
        <rect x="6" y="29" width="8" height="20" rx="3.5" fill="#94A3B8" stroke="#334155" stroke-width="1.8" />
        <rect x="50" y="29" width="8" height="20" rx="3.5" fill="#94A3B8" stroke="#334155" stroke-width="1.8" />
        <polygon points="7,49 10,60 13,49" fill="#F97316" />
        <polygon points="8.5,49 10,56 11.5,49" fill="#FDE047" />
        <polygon points="51,49 54,60 57,49" fill="#F97316" />
        <polygon points="52.5,49 54,56 55.5,49" fill="#FDE047" />
      }

      <!-- Ninja Flowing Ribbons behind Owl -->
      @if (equippedItem() === 'ninja_band') {
        <path d="M51 20L61 17L58 23Z" fill="#DC2626" />
        <path d="M51 22L62 25L56 28Z" fill="#B91C1C" />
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

      @if (equippedItem() === 'firefighter_helmet') {
        <ellipse cx="32" cy="17" rx="22" ry="4" fill="#B91C1C" />
        <path d="M15 17C16 7 24 4 32 4C40 4 48 7 49 17Z" fill="#EF4444" stroke="#991B1B" stroke-width="1.8" />
        <polygon points="32,7 37,10 35,15 29,15 27,10" fill="#FACC15" stroke="#92400E" stroke-width="1.2" />
      }

      @if (equippedItem() === 'pirate_hat') {
        <path
          d="M10 18C14 8 24 5 32 5C40 5 50 8 54 18C45 15 19 15 10 18Z"
          fill="#1E293B"
          stroke="#FACC15"
          stroke-width="1.8"
        />
        <circle cx="32" cy="11.5" r="3" fill="#FACC15" />
      }

      @if (equippedItem() === 'ninja_band') {
        <rect x="12" y="17" width="40" height="5.5" rx="2.5" fill="#0F172A" stroke="#DC2626" stroke-width="1.4" />
        <rect x="25" y="17.8" width="14" height="4" rx="1.2" fill="#E2E8F0" />
        <circle cx="32" cy="19.8" r="1.3" fill="#2563EB" />
      }

      @if (equippedItem() === 'lab_goggles') {
        <rect x="11" y="25" width="42" height="4" fill="#334155" />
        <circle cx="22" cy="28" r="8" fill="rgba(16, 185, 129, 0.38)" stroke="#059669" stroke-width="2.6" />
        <circle cx="42" cy="28" r="8" fill="rgba(16, 185, 129, 0.38)" stroke="#059669" stroke-width="2.6" />
        <circle cx="20" cy="25.5" r="1.8" fill="#ECFDF5" />
        <circle cx="40" cy="25.5" r="1.8" fill="#ECFDF5" />
      }

      @if (equippedItem() === 'diamond_champion') {
        <ellipse cx="32" cy="6" rx="14" ry="3.2" fill="none" stroke="#38BDF8" stroke-width="2.2" />
        <polygon
          points="19,17 22,8 28,14 32,6 36,14 42,8 45,17"
          fill="#38BDF8"
          stroke="#FACC15"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <polygon points="32,8 35,12 32,16 29,12" fill="#E0F2FE" />
      }
    </svg>
  `,
})
export class OwlMascotComponent {
  readonly equippedItem = input<string>('classic_cap');
  readonly size = input<number>(38);
}
