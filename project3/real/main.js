import { mount } from 'svelte'
import '../src/app.css'
import App from '../src/App.svelte'

// one photo per card (Wikimedia Commons, plus one NOAA photo the user supplied), in card order (the file names start with the card number)
const photos = Object.entries(import.meta.glob('./photos/*.jpg', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b)).map(([, url]) => url)

const c = (title, file, author, licence) => ({ title, url: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_')), author, licence })
const credits = [
  c('M&M wrapper in leaf litter', 'M & M wrapper leaf litter.jpg', 'Visviva', 'CC0'),
  c('Litter on Carling Street, London, Ontario', 'Litter on Carling Street in London, Ontario.jpg', 'Gogerr', 'CC BY 4.0'),
  c('Groton town dump on the Nashua River (1973)', 'GROTON TOWN DUMP ON THE BANKS OF THE OXBOW SECTION OF THE NASHUA RIVER - NARA - 553454.jpg', 'Ivan Massar', 'public domain'),
  c('Plastic in the Marilao River', '1078Garbage-plastic pollution in Marilao River 04.jpg', 'JFVelasquez Floro', 'CC0'),
  c('Garbage in Himalayan rivers', 'Garbage in Himalayan Rivers.jpg', 'Shobhla-Himachal', 'CC BY-SA 4.0'),
  c('Plastic pollution in Santa Luzia, Cape Verde', 'Plastic Pollution in Santa Luzia, Cape Verde.jpg', 'CaptainDarwin', 'CC BY-SA 4.0'),
  c('Plastic pollution underwater, Calanques de Marseille', 'Plastic pollution underwater - Calanques de Marseille, Projet Sentinelle.jpg', 'Karim Saari', 'CC BY 4.0'),
  c('Angel hair microplastics', 'Angel Hair microplastics.jpg', 'Gabriele85', 'CC0'),
  { title: 'Plastic bag at 3,767 m on Enigma Seamount, off the Mariana Islands', url: 'https://oceanexplorer.noaa.gov/okeanos/explorations/ex1605/welcome.html', author: 'NOAA Office of Ocean Exploration and Research, 2016 Deepwater Exploration of the Marianas', licence: 'public domain' },
  c('Oregon beach cleanup volunteers', 'Oregon-beach-cleanup-ocean-blue-project-volunteers.jpg', 'Ocean Blue Project, Inc.', 'CC BY-SA 4.0'),
  c('Clean Event Station, Duwamish River Festival', 'Clean Event Station (3853583086).jpg', 'US Environmental Protection Agency', 'public domain'),
]

mount(App, { target: document.getElementById('app'), props: { photos, credits } })
