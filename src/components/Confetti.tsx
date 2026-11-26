import React, { useMemo } from 'react';
import { motion } from 'motion/react';

// Color palette for high-end vibrant confetti
const CONFETTI_COLORS = [
  '#10B981', // emerald-500
  '#3B82F6', // blue-500
  '#F59E0B', // amber-500
  '#EF4444', // red-500
  '#EC4899', // pink-500
  '#8B5CF6', // violet-500
  '#F97316', // orange-500
  '#06B6D4', // cyan-500
];

interface Particle {
  id: number;
  x: number;          // percent of screen width (0-100)
  size: number;       // in pixels
  color: string;
  delay: number;      // animation delay in s
  duration: number;   // fall duration in s
  rotation: number;   // final spin degrees
  drift: number;      // horizontal movement drift
  shape: 'circle' | 'square' | 'triangle';
}

export function Confetti() {
  const particles = useMemo(() => {
    const arr: Particle[] = [];
    const shapes: ('circle' | 'square' | 'triangle')[] = ['circle', 'square', 'triangle'];
    
    for (let i = 0; i < 120; i++) {
      arr.push({
        id: i,
        x: Math.random() * 100,
        size: Math.random() * 8 + 6, // 6px to 14px
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        delay: Math.random() * 0.8, // staggered starts
        duration: Math.random() * 2.5 + 2.0, // 2s to 4.5s fall times
        rotation: Math.random() * 720 - 360, // multiple rotations
        drift: Math.random() * 20 - 10, // drift left or right by up to 10%
        shape: shapes[Math.floor(Math.random() * shapes.length)],
      });
    }
    return arr;
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-[200]">
      {particles.map((p) => {
        // Build shape style
        let borderStyle: React.CSSProperties = {};
        if (p.shape === 'circle') {
          borderStyle = { borderRadius: '50%' };
        } else if (p.shape === 'triangle') {
          borderStyle = {
            width: 0,
            height: 0,
            backgroundColor: 'transparent',
            borderLeft: `${p.size / 2}px solid transparent`,
            borderRight: `${p.size / 2}px solid transparent`,
            borderBottom: `${p.size}px solid ${p.color}`,
          };
        }

        const initialStyle: React.CSSProperties = {
          position: 'absolute',
          left: `${p.x}%`,
          top: '-20px',
          zIndex: 200,
          opacity: 0.85,
          ...(p.shape !== 'triangle' ? {
            width: `${p.size}px`,
            height: p.shape === 'square' ? `${p.size * 0.7}px` : `${p.size}px`,
            backgroundColor: p.color,
          } : {}),
          ...borderStyle,
        };

        return (
          <motion.div
            key={p.id}
            style={initialStyle}
            animate={{
              y: ['0vh', '110vh'],
              x: [`${p.x}%`, `${p.x + p.drift}%`],
              rotate: [0, p.rotation],
              opacity: [0.85, 0.85, 0],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              ease: 'easeOut',
              repeat: Infinity,
            }}
          />
        );
      })}
    </div>
  );
}
