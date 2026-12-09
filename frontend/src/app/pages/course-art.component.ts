import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';

interface Point { x: number; y: number; depth: number }

export type Artwork = 'helix' | 'pyramid' | 'database' | 'layers' | 'cubes' | 'rings' | 'network';

export function courseArtwork(title: string): Artwork {
  if (/mysql|sql/i.test(title)) return 'database';
  if (/database/i.test(title)) return 'layers';
  if (/oop|object.oriented/i.test(title)) return 'cubes';
  if (/collections|data structures/i.test(title)) return 'network';
  if (/threads|intermediate/i.test(title)) return 'rings';
  if (/fundamentals|arrays/i.test(title)) return 'layers';
  return 'helix';
}

@Component({
  selector: 'app-course-art',
  standalone: true,
  template: `
    <canvas #art aria-hidden="true"></canvas>
  `,
  styles: [`
    :host { position:absolute; inset:0 0 0 auto; width:41%; }
    :host(.inline-art) { position:absolute; inset:0; width:100%; height:100%; }
    canvas { display:block; width:100%; height:100%; pointer-events:none; }
    @media (max-width:520px) {
      :host { width:34%; }
      canvas { opacity:.7; }
    }
  `]
})
export class CourseArtComponent implements AfterViewInit, OnDestroy {
  @Input() set artwork(value: Artwork) { this.shape = value; this.draw(); }
  @Input() animated = true;
  private shape: Artwork = 'helix';

  @ViewChild('art') private art!: ElementRef<HTMLCanvasElement>;
  private readonly zone = inject(NgZone);
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private context?: CanvasRenderingContext2D;
  private observer?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private visible = false;
  private frame = 0;
  private previous = 0;
  private angle = .9;
  private width = 0;
  private height = 0;

  ngAfterViewInit() {
    const canvas = this.art.nativeElement;
    this.context = canvas.getContext('2d') ?? undefined;
    if (!this.context) return;
    this.zone.runOutsideAngular(() => {
      this.observer = new ResizeObserver(() => {
        const bounds = canvas.getBoundingClientRect();
        this.width = bounds.width;
        this.height = bounds.height;
        const scale = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(this.width * scale);
        canvas.height = Math.round(this.height * scale);
        this.context?.setTransform(scale, 0, 0, scale, 0, 0);
        this.draw();
      });
      this.observer.observe(canvas);
      this.visibilityObserver = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        this.schedule();
      });
      this.visibilityObserver.observe(canvas);
      this.motion.addEventListener('change', this.schedule);
      this.schedule();
    });
  }

  ngOnDestroy() {
    this.observer?.disconnect();
    this.visibilityObserver?.disconnect();
    this.motion.removeEventListener('change', this.schedule);
    cancelAnimationFrame(this.frame);
  }

  private readonly schedule = () => {
    cancelAnimationFrame(this.frame);
    this.previous = 0;
    if (this.visible && this.animated && !this.motion.matches) this.frame = requestAnimationFrame(this.tick);
    else this.draw();
  };

  private readonly tick = (time: number) => {
    if (this.previous) this.angle = (this.angle + Math.min(time - this.previous, 40) * .0008) % (2 * Math.PI);
    this.previous = time;
    this.draw();
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw() {
    const ctx = this.context;
    const {width, height} = this;
    if (!ctx || !width || !height) return;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    if (this.shape !== 'helix') {
      this.drawGeometry(ctx, width, height);
      return;
    }
    const radius = Math.min(width * .30, height * .25);
    const point = (t: number, phase: number): Point => {
      const turn = t * 3.6 * Math.PI + this.angle + phase;
      const depth = Math.sin(turn);
      return {
        x: width * (.53 + (.5 - t) * .30) + radius * Math.cos(turn) * (1 + depth * .12),
        y: height * (.12 + t * .76) + depth * radius * .13,
        depth
      };
    };
    const colors = ['#673dbb', '#187a83'];
    const samples = 100;
    const strands = colors.map((_, side) => Array.from({length: samples + 1},
      (_, index) => point(index / samples, side * Math.PI)));
    const drawStrands = (front: boolean) => {
      for (const [side, strand] of strands.entries()) {
        ctx.beginPath();
        for (let i = 1; i < strand.length; i++) {
          const a = strand[i - 1];
          const b = strand[i];
          if ((a.depth + b.depth >= 0) !== front) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.strokeStyle = colors[side];
        ctx.globalAlpha = front ? .98 : .32;
        ctx.lineWidth = front ? 3.5 : 2.4;
        ctx.stroke();
      }
    };

    drawStrands(false);
    for (let i = 6; i < samples; i += 5) {
      const a = strands[0][i];
      const b = strands[1][i];
      const glow = (1 + Math.sin(i * .17 + this.angle * 2)) / 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#f9f0ff';
      ctx.globalAlpha = .30 + glow * .60;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    drawStrands(true);
    for (const [side, strand] of strands.entries()) {
      for (let i = 6; i < samples; i += 5) {
        const {x, y, depth} = strand[i];
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + depth * .9, 0, 2 * Math.PI);
        ctx.fillStyle = depth > 0 ? '#faf4ff' : colors[side];
        ctx.globalAlpha = depth > 0 ? .95 : .45;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  private drawGeometry(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const size = Math.min(width, height) * .36;
    const yaw = this.angle;
    const pitch = .34;
    const project = (x: number, y: number, z: number): Point => {
      const across = x * Math.cos(yaw) - z * Math.sin(yaw);
      const depth = x * Math.sin(yaw) + z * Math.cos(yaw);
      return {
        x: width / 2 + size * across,
        y: height / 2 + size * (y * Math.cos(pitch) + depth * Math.sin(pitch)),
        depth
      };
    };
    type Vertex = [number, number, number];
    const square = (y: number, r: number): Vertex[] => [[-r,y,-r],[r,y,-r],[r,y,r],[-r,y,r]];
    const ring = (y: number, r: number): Vertex[] => Array.from({length: 40}, (_, i) => {
      const angle = i * Math.PI / 20;
      return [r * Math.cos(angle), y, r * Math.sin(angle)];
    });
    const edges: {a:Point; b:Point; color:string}[] = [];
    const purple = '#6640a7', teal = '#23777f';
    const edge = (a: Vertex, b: Vertex, color: string) => edges.push({a: project(...a), b: project(...b), color});
    const outline = (points: Vertex[], color: string) => points.forEach((p, i) => edge(p, points[(i + 1) % points.length], color));

    switch (this.shape) {
      case 'pyramid': {
        const apex: Vertex = [0,-1,0];
        const base = square(.62, .81);
        base.forEach((corner, i) => edge(apex, corner, i % 2 ? teal : purple));
        for (let i = 1; i <= 9; i++) outline(square(-1 + i * .18, i * .09), i % 2 ? purple : teal);
        break;
      }
      case 'database': {
        const levels = [-.76,-.45,-.15,.15,.45,.76];
        levels.forEach((y, i) => outline(ring(y,.8), i % 2 ? purple : teal));
        for (const i of [0, 10, 20, 30]) edge(ring(-.76,.8)[i],ring(.76,.8)[i],teal);
        break;
      }
      case 'layers':
      case 'cubes': {
        const levels = this.shape === 'cubes' ? [-.76,.76] : [-.72,-.36,0,.36,.72];
        levels.forEach((y,i) => outline(square(y,.68), i % 2 ? teal : purple));
        if (this.shape === 'cubes') {
          square(-.76,.68).forEach((p,i) => edge(p,square(.76,.68)[i],teal));
          outline(square(0,.34),purple);
        }
        break;
      }
      case 'network': {
        const nodes = ring(.52,.88);
        const center: Vertex = [0,-.65,0];
        for (const i of [0, 8, 16, 24, 32]) {
          edge(center,nodes[i],purple);
          edge(nodes[i],nodes[(i+16)%40],teal);
        }
        break;
      }
      case 'rings':
        outline(ring(-.50,.70),purple);
        outline(ring(0,.93),teal);
        outline(ring(.50,.70),purple);
        break;
    }
    edges.sort((a,b) => (a.a.depth + a.b.depth) - (b.a.depth + b.b.depth));
    for (const {a,b,color} of edges) {
      const depth = (a.depth + b.depth) / 2;
      ctx.globalAlpha = .53 + depth * .27;
      ctx.strokeStyle = color;
      ctx.lineWidth = depth > 0 ? 2.1 : 1.4;
      ctx.beginPath();
      ctx.moveTo(a.x,a.y);
      ctx.lineTo(b.x,b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

}
