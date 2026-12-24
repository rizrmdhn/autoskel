import './global.css';
import './src/skeletons';
import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { Uniwind } from 'uniwind';
import { App } from './src/App';

// The web playground embeds this app and passes its own theme.
if (Platform.OS === 'web') {
  const theme = new URLSearchParams(window.location.search).get('theme');
  if (theme === 'light' || theme === 'dark') Uniwind.setTheme(theme);
}

registerRootComponent(App);
