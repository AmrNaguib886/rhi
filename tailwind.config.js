/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./server/views/**/*.{ejs,html}",
    "./public/js/**/*.{js,html}",
  "./server/views/index.ejs"],
  theme: {
    extend: { colors: {
      primary: '#1E40AF',      // e.g., a deep blue for headers/buttons
      secondary: '#F59E0B',    // a complementary accent color
      background: '#F3F4F6',   // a light gray for page backgrounds
      text: '#374151',         // a dark gray for body text
    },

    animation: {
      'fade-in': 'fade-in 0.5s ease-out forwards',
        'slide-up': 'slide-up 0.5s ease-out forwards',
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'], // Use a modern, clean font (Inter is popular)
      serif: ['Merriweather', 'serif'],            // For headings or body text if desired
    },
    spacing: {
      // Customize spacing scale if needed
      '72': '18rem',
      '84': '21rem',
      '96': '24rem',
    },
  
  
  
  },
  },
  plugins: [],
}

