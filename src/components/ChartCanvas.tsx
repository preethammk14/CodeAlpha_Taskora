import React, { useEffect, useRef } from 'react';
import Chart, { type ChartConfiguration } from 'chart.js/auto';
import { useTheme } from '../context/ThemeContext';

interface ChartCanvasProps {
  config: ChartConfiguration;
  height?: number;
  ariaLabel: string;
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({ config, height = 220, ariaLabel }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const styles = getComputedStyle(document.documentElement);
    const textColor = styles.getPropertyValue('--chart-text').trim() || (resolvedTheme === 'dark' ? '#C4C9E4' : '#374151');
    const gridColor = styles.getPropertyValue('--chart-grid').trim() || (resolvedTheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(17,24,39,0.08)');

    Chart.defaults.color = textColor;
    Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";

    const isRadial = config.type === 'doughnut' || config.type === 'pie';

    const mergedConfig: ChartConfiguration = {
      ...config,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        ...config.options,
        plugins: {
          ...config.options?.plugins,
          legend: {
            ...config.options?.plugins?.legend,
            labels: {
              color: textColor,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              ...config.options?.plugins?.legend?.labels,
            },
          },
        },
        ...(isRadial
          ? {}
          : {
              scales: {
                x: {
                  grid: { color: gridColor },
                  ticks: { color: textColor, font: { size: 11 } },
                },
                y: {
                  beginAtZero: true,
                  grid: { color: gridColor },
                  ticks: { color: textColor, precision: 0, font: { size: 11 } },
                },
              },
            }),
      },
    };

    chartRef.current = new Chart(canvas, mergedConfig);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [config, resolvedTheme]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} aria-label={ariaLabel} role="img" />
    </div>
  );
};
