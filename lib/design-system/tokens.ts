///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

/**
 * Material Design 3 Design Tokens
 * Based on M3 Dynamic Color system adapted for Ocean Wave theme
 * @see https://m3.material.io/foundations/design-tokens
 */

export const designTokens = {
  // === Color System (M3 Dynamic Color) ===
  color: {
    // Primary (Ocean Blue)
    primary: {
      DEFAULT: '#0B6BA8',      // M3 primary
      on: '#FFFFFF',           // on-primary
      container: '#C9E6FF',    // primary-container
      onContainer: '#001E2E',  // on-primary-container
    },
    // Secondary (Teal)
    secondary: {
      DEFAULT: '#4F6370',
      on: '#FFFFFF',
      container: '#D2E5F5',
      onContainer: '#0B1D2A',
    },
    // Tertiary (Mint)
    tertiary: {
      DEFAULT: '#5F5C7D',
      on: '#FFFFFF',
      container: '#E5DEFF',
      onContainer: '#1B1736',
    },
    // Error
    error: {
      DEFAULT: '#BA1A1A',
      on: '#FFFFFF',
      container: '#FFDAD6',
      onContainer: '#410002',
    },
    // Success (Custom extension)
    success: {
      DEFAULT: '#146C43',
      on: '#FFFFFF',
      container: '#C6F6D5',
      onContainer: '#002106',
    },
    // Warning (Custom extension)
    warning: {
      DEFAULT: '#845B00',
      on: '#FFFFFF',
      container: '#FFDEA3',
      onContainer: '#2A1800',
    },
    // Surfaces
    surface: {
      DEFAULT: '#FBFCFE',        // surface
      dim: '#D9E3EA',            // surface-dim
      bright: '#FBFCFE',         // surface-bright
      containerLowest: '#FFFFFF',
      containerLow: '#F3F8FC',
      container: '#EDF1F6',
      containerHigh: '#E7ECF0',
      containerHighest: '#E1E6EA',
      on: '#191C1E',             // on-surface
      onVariant: '#41484D',      // on-surface-variant
    },
    // Inverse
    inverseSurface: '#2E3133',
    inverseOnSurface: '#EFF1F3',
    inversePrimary: '#8CCDFF',
    // Outline
    outline: {
      DEFAULT: '#71787E',
      variant: '#C1C7CE',
    },
    // Scrim
    scrim: '#000000',
    // Shadow
    shadow: '#000000',
  },
  
  // === Typography Scale (M3) ===
  typography: {
    display: {
      large: { 
        fontSize: '57px', 
        lineHeight: '64px', 
        fontWeight: '400', 
        letterSpacing: '-0.25px' 
      },
      medium: { 
        fontSize: '45px', 
        lineHeight: '52px', 
        fontWeight: '400', 
        letterSpacing: '0' 
      },
      small: { 
        fontSize: '36px', 
        lineHeight: '44px', 
        fontWeight: '400', 
        letterSpacing: '0' 
      },
    },
    headline: {
      large: { 
        fontSize: '32px', 
        lineHeight: '40px', 
        fontWeight: '400', 
        letterSpacing: '0' 
      },
      medium: { 
        fontSize: '28px', 
        lineHeight: '36px', 
        fontWeight: '400', 
        letterSpacing: '0' 
      },
      small: { 
        fontSize: '24px', 
        lineHeight: '32px', 
        fontWeight: '400', 
        letterSpacing: '0' 
      },
    },
    title: {
      large: { 
        fontSize: '22px', 
        lineHeight: '28px', 
        fontWeight: '500', 
        letterSpacing: '0' 
      },
      medium: { 
        fontSize: '16px', 
        lineHeight: '24px', 
        fontWeight: '500', 
        letterSpacing: '0.15px' 
      },
      small: { 
        fontSize: '14px', 
        lineHeight: '20px', 
        fontWeight: '500', 
        letterSpacing: '0.1px' 
      },
    },
    body: {
      large: { 
        fontSize: '16px', 
        lineHeight: '24px', 
        fontWeight: '400', 
        letterSpacing: '0.5px' 
      },
      medium: { 
        fontSize: '14px', 
        lineHeight: '20px', 
        fontWeight: '400', 
        letterSpacing: '0.25px' 
      },
      small: { 
        fontSize: '12px', 
        lineHeight: '16px', 
        fontWeight: '400', 
        letterSpacing: '0.4px' 
      },
    },
    label: {
      large: { 
        fontSize: '14px', 
        lineHeight: '20px', 
        fontWeight: '500', 
        letterSpacing: '0.1px' 
      },
      medium: { 
        fontSize: '12px', 
        lineHeight: '16px', 
        fontWeight: '500', 
        letterSpacing: '0.5px' 
      },
      small: { 
        fontSize: '11px', 
        lineHeight: '16px', 
        fontWeight: '500', 
        letterSpacing: '0.5px' 
      },
    },
  },
  
  // === Spacing (8dp grid) ===
  spacing: {
    0: '0px',
    1: '4px',    // 0.5 unit
    2: '8px',    // 1 unit (base)
    3: '12px',   // 1.5 units
    4: '16px',   // 2 units
    5: '20px',   // 2.5 units
    6: '24px',   // 3 units
    7: '28px',   // 3.5 units
    8: '32px',   // 4 units
    10: '40px',  // 5 units
    12: '48px',  // 6 units
    14: '56px',  // 7 units
    16: '64px',  // 8 units
    20: '80px',  // 10 units
    24: '96px',  // 12 units
  },
  
  // === Elevation (M3) ===
  elevation: {
    0: 'none',
    1: '0px 1px 2px rgba(0, 0, 0, 0.3), 0px 1px 3px 1px rgba(0, 0, 0, 0.15)',
    2: '0px 1px 2px rgba(0, 0, 0, 0.3), 0px 2px 6px 2px rgba(0, 0, 0, 0.15)',
    3: '0px 4px 8px 3px rgba(0, 0, 0, 0.15), 0px 1px 3px rgba(0, 0, 0, 0.3)',
    4: '0px 6px 10px 4px rgba(0, 0, 0, 0.15), 0px 2px 3px rgba(0, 0, 0, 0.3)',
    5: '0px 8px 12px 6px rgba(0, 0, 0, 0.15), 0px 4px 4px rgba(0, 0, 0, 0.3)',
  },
  
  // === Border Radius (M3) ===
  shape: {
    none: '0px',
    extraSmall: '4px',
    small: '8px',
    medium: '12px',
    large: '16px',
    extraLarge: '28px',
    full: '9999px',
  },
  
  // === State Layers (M3) - Opacity values ===
  state: {
    hover: 0.08,    // 8% opacity
    focus: 0.12,    // 12% opacity
    pressed: 0.12,  // 12% opacity
    dragged: 0.16,  // 16% opacity
    disabled: 0.38, // 38% opacity (for content)
    disabledContainer: 0.12, // 12% opacity (for containers)
  },
  
  // === Motion (M3) ===
  motion: {
    duration: {
      short1: '50ms',
      short2: '100ms',
      short3: '150ms',
      short4: '200ms',
      medium1: '250ms',
      medium2: '300ms',
      medium3: '350ms',
      medium4: '400ms',
      long1: '450ms',
      long2: '500ms',
      long3: '550ms',
      long4: '600ms',
      extraLong1: '700ms',
      extraLong2: '800ms',
      extraLong3: '900ms',
      extraLong4: '1000ms',
    },
    easing: {
      standard: 'cubic-bezier(0.2, 0.0, 0, 1.0)',
      standardDecelerate: 'cubic-bezier(0, 0, 0, 1)',
      standardAccelerate: 'cubic-bezier(0.3, 0, 1, 1)',
      emphasized: 'cubic-bezier(0.2, 0.0, 0, 1.0)',
      emphasizedDecelerate: 'cubic-bezier(0.05, 0.7, 0.1, 1.0)',
      emphasizedAccelerate: 'cubic-bezier(0.3, 0.0, 0.8, 0.15)',
      legacy: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
      legacyDecelerate: 'cubic-bezier(0.0, 0.0, 0.2, 1)',
      legacyAccelerate: 'cubic-bezier(0.4, 0.0, 1, 1)',
      linear: 'cubic-bezier(0, 0, 1, 1)',
    },
  },
} as const;

export type DesignTokens = typeof designTokens;
