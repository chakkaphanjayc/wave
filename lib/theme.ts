import { createTheme } from "@mui/material/styles";

// Ocean Wave Theme - Material Design 3
export const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#0077b6", // Ocean Primary
      light: "#00a8e8", // Ocean Light
      dark: "#004d73", // Ocean Deep
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#008c9e", // Wave Teal
      light: "#00d9ff", // Wave Aqua
      dark: "#006d7a",
      contrastText: "#ffffff",
    },
    success: {
      main: "#b8f2e6", // Wave Mint
      dark: "#90d5c9",
    },
    warning: {
      main: "#ff9f43", // Sunset
      light: "#ffb76b",
    },
    error: {
      main: "#ff6b6b", // Coral
      light: "#ff8787",
    },
    background: {
      default: "#f0f9ff", // Surface Ocean
      paper: "#ffffff", // Surface Elevated
    },
    text: {
      primary: "#023047", // Text Primary
      secondary: "#457b9d", // Text Secondary
      disabled: "#8ecae6", // Text Disabled
    },
    divider: "rgba(0, 119, 182, 0.12)",
  },
  typography: {
    fontFamily: [
      'var(--font-geist-sans)',
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
    h1: {
      fontSize: '2.5rem',
      fontWeight: 600,
      letterSpacing: '-0.02em',
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 600,
      letterSpacing: '-0.01em',
      lineHeight: 1.3,
    },
    h3: {
      fontSize: '1.75rem',
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h4: {
      fontSize: '1.5rem',
      fontWeight: 500,
      lineHeight: 1.4,
    },
    h5: {
      fontSize: '1.25rem',
      fontWeight: 500,
      lineHeight: 1.5,
    },
    h6: {
      fontSize: '1rem',
      fontWeight: 500,
      lineHeight: 1.6,
    },
    subtitle1: {
      fontSize: '1rem',
      fontWeight: 500,
      letterSpacing: '0.01em',
    },
    subtitle2: {
      fontSize: '0.875rem',
      fontWeight: 500,
      letterSpacing: '0.01em',
    },
    body1: {
      fontSize: '1rem',
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    button: {
      fontWeight: 500,
      letterSpacing: '0.5px',
      textTransform: 'none',
    },
  },
  shape: {
    borderRadius: 12, // Material Design rounded corners
  },
  shadows: [
    'none',
    '0 1px 2px 0 rgba(0, 119, 182, 0.05)',
    '0 1px 3px 0 rgba(0, 119, 182, 0.1), 0 1px 2px 0 rgba(0, 119, 182, 0.06)',
    '0 4px 6px -1px rgba(0, 119, 182, 0.1), 0 2px 4px -2px rgba(0, 119, 182, 0.1)',
    '0 10px 15px -3px rgba(0, 119, 182, 0.1), 0 4px 6px -4px rgba(0, 119, 182, 0.1)',
    '0 20px 25px -5px rgba(0, 119, 182, 0.1), 0 8px 10px -6px rgba(0, 119, 182, 0.1)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
    '0 25px 50px -12px rgba(0, 119, 182, 0.25)',
  ],
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '24px', // Pill shape
          padding: '8px 24px',
          fontWeight: 500,
          letterSpacing: '0.5px',
          textTransform: 'none',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            transform: 'translateY(-2px)',
          },
        },
        contained: {
          boxShadow: '0 4px 6px -1px rgba(0, 119, 182, 0.1)',
          '&:hover': {
            boxShadow: '0 10px 15px -3px rgba(0, 119, 182, 0.1)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '16px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: '0 20px 25px -5px rgba(0, 119, 182, 0.1)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        rounded: {
          borderRadius: '12px',
        },
        elevation1: {
          boxShadow: '0 1px 2px 0 rgba(0, 119, 182, 0.05)',
        },
        elevation2: {
          boxShadow: '0 4px 6px -1px rgba(0, 119, 182, 0.1)',
        },
        elevation3: {
          boxShadow: '0 10px 15px -3px rgba(0, 119, 182, 0.1)',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'linear-gradient(135deg, #0077b6 0%, #00a8e8 100%)',
          boxShadow: '0 4px 6px -1px rgba(0, 119, 182, 0.1)',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '12px',
          },
        },
      },
    },
  },
});

// Dark Ocean Theme
export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#00a8e8", // Ocean Light (brighter for dark mode)
      light: "#00c9ff",
      dark: "#0077b6",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#00d9ff", // Wave Aqua
      light: "#4de6ff",
      dark: "#008c9e",
      contrastText: "#000000",
    },
    background: {
      default: "#011627", // Deep ocean
      paper: "#023047", // Ocean surface
    },
    text: {
      primary: "#f0f9ff",
      secondary: "#8ecae6",
      disabled: "#457b9d",
    },
    divider: "rgba(0, 168, 232, 0.12)",
  },
  typography: theme.typography,
  shape: theme.shape,
  shadows: theme.shadows,
  components: {
    ...theme.components,
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'linear-gradient(135deg, #023047 0%, #0077b6 100%)',
          boxShadow: '0 4px 6px -1px rgba(0, 168, 232, 0.2)',
        },
      },
    },
  },
});
