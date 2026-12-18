import { createRoot } from 'react-dom/client'
import 'mapbox-gl/dist/mapbox-gl.css'
import '@fontsource/jetbrains-mono/300.css'
import '@fontsource/jetbrains-mono/500.css'
import './editor.css'
import '../src/style.css'
import '../themes/themes.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
