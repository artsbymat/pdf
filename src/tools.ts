import type { Tool } from './workspace'

export const home = {
  name: 'pdf',
  description:
    'Gabungkan, pisahkan, kompres, dan atur halaman PDF langsung di browser.',
}

export const tools: { slug: Tool; name: string; description: string }[] = [
  {
    slug: 'merge',
    name: 'Merge PDF',
    description: 'Gabungkan beberapa file menjadi satu PDF.',
  },
  {
    slug: 'split',
    name: 'Split PDF',
    description: 'Ambil halaman atau rentang tertentu.',
  },
  {
    slug: 'compress',
    name: 'Compress PDF',
    description: 'Perkecil ukuran file PDF.',
  },
  {
    slug: 'organize',
    name: 'Organize PDF',
    description: 'Pindahkan, putar, atau hapus halaman.',
  },
]
