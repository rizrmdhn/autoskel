import { Ionicons } from '@expo/vector-icons';
import { withSkeleton } from '@rizrmdhn/autoskel-native/react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

// Imported in `index.ts`, before anything renders. With the Babel plugin, plain ones then work everywhere.
withSkeleton(Image, 'media');
withSkeleton(Ionicons, 'block');
withSkeleton(LinearGradient, 'card');
