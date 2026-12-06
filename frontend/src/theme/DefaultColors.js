import { createTheme } from "@mui/material/styles";
import typography from "./Typography";
import { shadows } from "./Shadows";

const baselightTheme = createTheme({
  direction: 'ltr',
  palette: {
    primary: {
      main: '#4F46E5',
      light: '#EEF2FF',
      dark: '#3730A3',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#C57643',
      light: '#F7ECE4',
      dark: '#94542F',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#238469',
      light: '#E7F4EE',
      dark: '#17634E',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#397C9B',
      light: '#E8F3F7',
      dark: '#255B73',
      contrastText: '#FFFFFF',
    },
    error: {
      main: '#C65450',
      light: '#FAECEA',
      dark: '#993C39',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#C8872B',
      light: '#FBF2E3',
      dark: '#94601B',
      contrastText: '#FFFFFF',
    },
    purple: {
      A50: '#F3EFF5',
      A100: '#76627E',
      A200: '#8C7894',
    },
    grey: {
      100: '#F4F7F6',
      200: '#EAF0EE',
      300: '#DCE5E2',
      400: '#91A29E',
      500: '#657772',
      600: '#334641',
    },
    text: {
      primary: '#172B28',
      secondary: '#5D706B',
    },
    background: {
      default: '#F7F8FC',
      paper: '#FFFFFF',
    },
    action: {
      disabledBackground: 'rgba(23, 43, 40, 0.08)',
      hoverOpacity: 0.06,
      hover: '#EDF4F2',
      selected: '#E4F3F0',
    },
    divider: '#E1E9E6',
  },
  typography,
  shadows,
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
              '--app-shell': '#F7F8FC',
              '--app-ink': '#172033',
              '--app-accent': '#4F46E5',
          '--app-copper': '#C57643',
        },
        body: {
          minHeight: '100vh',
          color: '#172033',
          backgroundColor: '#F7F8FC',
          backgroundImage: 'linear-gradient(180deg, rgba(79, 70, 229, 0.025), transparent 280px)',
          backgroundAttachment: 'fixed',
        },
        '::selection': {
          color: '#3730A3',
          backgroundColor: '#DDDDFC',
        },
        '*:focus-visible': {
          outline: '3px solid rgba(79, 70, 229, 0.32)',
          outlineOffset: 2,
        },
        '@keyframes app-surface-enter': {
          from: { opacity: 0, transform: 'translateY(8px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        '.page-wrapper .MuiContainer-root > *': {
          animation: 'app-surface-enter 360ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        },
        '.MuiCard-root': {
          animation: 'app-surface-enter 360ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        },
        '::-webkit-scrollbar': {
          width: 10,
          height: 10,
        },
        '::-webkit-scrollbar-thumb': {
          border: '3px solid #F4F7F6',
          borderRadius: 8,
          backgroundColor: '#B8C8C3',
        },
        '::-webkit-scrollbar-thumb:hover': {
          backgroundColor: '#91A59F',
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            scrollBehavior: 'auto !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: ({ theme }) => ({
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 8,
          boxShadow: theme.shadows[2],
        }),
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderBottom: `1px solid ${theme.palette.divider}`,
          backgroundImage: 'none',
          boxShadow: 'none',
        }),
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderColor: theme.palette.divider,
          backgroundImage: 'none',
          boxShadow: 'none',
        }),
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600,
          textTransform: 'none',
          transition: 'transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease',
        },
        contained: {
          boxShadow: '0 2px 5px rgba(23, 43, 40, 0.12)',
          '&:hover': {
            transform: 'translateY(-1px)',
            boxShadow: '0 5px 12px rgba(23, 43, 40, 0.16)',
          },
          '&:active': {
            transform: 'translateY(0)',
          },
        },
        outlined: {
          borderColor: '#CBD8D4',
          '&:hover': {
            borderColor: '#0C746A',
            backgroundColor: 'rgba(12, 116, 106, 0.045)',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          transition: 'color 160ms ease, background-color 160ms ease, transform 160ms ease',
          '&:hover': {
            transform: 'translateY(-1px)',
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          backgroundColor: '#FFFFFF',
          transition: 'box-shadow 160ms ease, background-color 160ms ease',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#D4DEDB',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#9EB2AC',
          },
          '&.Mui-focused': {
            boxShadow: '0 0 0 3px rgba(12, 116, 106, 0.12)',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderColor: theme.palette.divider,
        }),
        head: {
          color: '#526560',
          backgroundColor: '#F0F5F3',
          fontWeight: 700,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          border: '1px solid #E1E9E6',
          borderRadius: 8,
          backgroundImage: 'none',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          border: '1px solid #E1E9E6',
          borderRadius: 8,
          boxShadow: '0 12px 32px rgba(23, 43, 40, 0.12)',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 5,
          backgroundColor: '#263C38',
          fontSize: '0.75rem',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 5,
          fontWeight: 600,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 6,
        },
      },
    },
  },
});

export { baselightTheme };
