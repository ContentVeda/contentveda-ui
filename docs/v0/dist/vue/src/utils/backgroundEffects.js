// Shared canvas background-effect engine used by contentveda-ui widgets (Banner, SlidingBanner,
// and anything else that renders a full-bleed <canvas> layer behind its content). This is
// deliberately a plain, framework-agnostic module — not a .lite.tsx component — so it compiles
// once and can be dropped into any component's onMount/onUpdate lifecycle without going through
// Mitosis codegen. New effects are added by registering a renderer in EFFECT_RENDERERS below;
// nothing else needs to change to make an effect available everywhere this engine is used.
function renderParticles(ctx, canvas, ctxBox) {
    const particles = [];
    for (let i = 0; i < 70; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 3 + 1,
            speedX: Math.random() * 1 - 0.5,
            speedY: Math.random() * -1 - 0.2,
            opacity: Math.random() * 0.5 + 0.1
        });
    }
    const animate = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            p.x += p.speedX;
            p.y += p.speedY;
            if (p.y < -10)
                p.y = canvas.height + 10;
            if (p.x < -10)
                p.x = canvas.width + 10;
            if (p.x > canvas.width + 10)
                p.x = -10;
        }
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    animate();
}
function renderWaves(ctx, canvas, ctxBox) {
    let time = 0;
    const animate = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        for (let i = 0; i <= canvas.width; i += 20) {
            ctx.lineTo(i, canvas.height - 80 + Math.sin(i * 0.005 + time) * 30);
        }
        // Continue the curve to the exact right edge (the 20px-stepped loop above
        // rarely lands exactly on canvas.width) before dropping to the bottom
        // corner — otherwise that last segment is a straight diagonal cut across
        // the wave instead of the wave itself reaching the edge.
        ctx.lineTo(canvas.width, canvas.height - 80 + Math.sin(canvas.width * 0.005 + time) * 30);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        for (let i = 0; i <= canvas.width; i += 20) {
            ctx.lineTo(i, canvas.height - 40 + Math.sin(i * 0.008 + time * 1.5) * 20);
        }
        ctx.lineTo(canvas.width, canvas.height - 40 + Math.sin(canvas.width * 0.008 + time * 1.5) * 20);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.fill();
        time += 0.03;
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    animate();
}
function renderRain(ctx, canvas, ctxBox, stormy) {
    const wind = stormy ? 2.4 : 1.2;
    const dropCount = stormy ? 220 : 140;
    const drops = [];
    for (let i = 0; i < dropCount; i++) {
        drops.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            len: Math.random() * 14 + (stormy ? 16 : 10),
            speed: (Math.random() * 4 + 6) * (stormy ? 1.6 : 1),
            opacity: Math.random() * 0.35 + 0.15
        });
    }
    // A thin "water" band along the bottom of the frame that raindrops land in and
    // ripple across, like rain hitting a puddle/pond.
    const waterLevel = () => canvas.height * 0.88;
    const ripples = [];
    const spawnRipple = (x, y) => {
        if (ripples.length > 90)
            ripples.shift();
        ripples.push({ x, y, r: 1, alpha: 0.5, maxR: Math.random() * 16 + 14 });
    };
    let nextFlashAt = performance.now() + Math.random() * 3000 + 1500;
    let flashUntil = 0;
    let boltUntil = 0;
    let bolt = [];
    const buildBolt = () => {
        const startX = Math.random() * canvas.width;
        const points = [{ x: startX, y: 0 }];
        let x = startX;
        let y = 0;
        const segments = 6 + Math.floor(Math.random() * 4);
        for (let i = 0; i < segments; i++) {
            y += canvas.height / segments;
            x += (Math.random() - 0.5) * 60;
            points.push({ x, y });
        }
        return points;
    };
    // Cap heavier effects to ~30fps instead of the display's native rate. These effects
    // are decorative background motion, not something that needs 60fps — leaving more of
    // the main thread free avoids the effect competing with (and delaying) things like a
    // parent SlidingBanner's own autoplay transition.
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (stormy) {
            if (t > nextFlashAt) {
                flashUntil = t + 120 + Math.random() * 100;
                boltUntil = t + 90;
                bolt = buildBolt();
                nextFlashAt = t + 2500 + Math.random() * 5500;
            }
            if (t < flashUntil) {
                ctx.fillStyle = `rgba(255, 255, 255, ${t < boltUntil ? 0.35 : 0.12})`;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            if (t < boltUntil && bolt.length > 1) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
                ctx.lineWidth = 2.5;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(bolt[0].x, bolt[0].y);
                for (let i = 1; i < bolt.length; i++)
                    ctx.lineTo(bolt[i].x, bolt[i].y);
                ctx.stroke();
            }
        }
        const wl = waterLevel();
        const waterGrad = ctx.createLinearGradient(0, wl, 0, canvas.height);
        waterGrad.addColorStop(0, 'rgba(148, 175, 214, 0.16)');
        waterGrad.addColorStop(1, 'rgba(30, 41, 82, 0.32)');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, wl, canvas.width, canvas.height - wl);
        // Drops/ripples are drawn in a handful of opacity "buckets" instead of one
        // beginPath()+stroke() call per particle. Canvas stroke() calls carry real
        // per-call overhead (path finalization/rasterization), and at 140-220 drops
        // plus up to 90 ripples that was ~300+ individual stroke calls every frame —
        // enough to compete with the main thread for something like a parent
        // SlidingBanner's autoplay timer. Bucketing collapses that to ~15 calls/frame
        // with no visible difference (opacity is quantized to steps of 0.05).
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.2;
        const dropBuckets = new Map();
        for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            const willLandInWater = d.y + d.len >= wl && d.y < wl;
            const x2 = d.x + wind * (d.len / 10);
            const y2 = Math.min(d.y + d.len, wl);
            const bucket = Math.round(d.opacity * 20) / 20;
            let arr = dropBuckets.get(bucket);
            if (!arr) {
                arr = [];
                dropBuckets.set(bucket, arr);
            }
            arr.push({ x: d.x, y: d.y, x2, y2 });
            if (willLandInWater)
                spawnRipple(x2, wl);
            d.x += wind;
            d.y += d.speed;
            if (d.y > canvas.height + d.len) {
                d.y = -d.len;
                d.x = Math.random() * canvas.width;
            }
            if (d.x > canvas.width + d.len)
                d.x = -d.len;
        }
        dropBuckets.forEach((segs, opacity) => {
            ctx.strokeStyle = `rgba(210, 225, 255, ${opacity})`;
            ctx.beginPath();
            for (let i = 0; i < segs.length; i++) {
                ctx.moveTo(segs[i].x, segs[i].y);
                ctx.lineTo(segs[i].x2, segs[i].y2);
            }
            ctx.stroke();
        });
        ctx.lineWidth = 1;
        const rippleBuckets = new Map();
        for (let i = ripples.length - 1; i >= 0; i--) {
            const r = ripples[i];
            r.r += 0.55;
            r.alpha *= 0.94;
            if (r.alpha < 0.02 || r.r > r.maxR) {
                ripples.splice(i, 1);
                continue;
            }
            const bucket = Math.round(r.alpha * 20) / 20;
            let arr = rippleBuckets.get(bucket);
            if (!arr) {
                arr = [];
                rippleBuckets.set(bucket, arr);
            }
            arr.push({ x: r.x, y: r.y, r: r.r });
        }
        rippleBuckets.forEach((circles, alpha) => {
            ctx.strokeStyle = `rgba(210, 230, 255, ${alpha})`;
            ctx.beginPath();
            for (let i = 0; i < circles.length; i++) {
                ctx.ellipse(circles[i].x, circles[i].y, circles[i].r, circles[i].r * 0.35, 0, 0, Math.PI * 2);
            }
            ctx.stroke();
        });
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function renderSun(ctx, canvas, ctxBox, rising) {
    let time = Math.random() * 1000;
    const cycleMs = 16000;
    const skyStops = rising
        ? [
            ['#1e1b4b', '#3730a3', '#f59e0b'],
            ['#312e81', '#c2410c', '#fbbf24']
        ]
        : [
            ['#7c2d12', '#c2410c', '#fbbf24'],
            ['#1e1b4b', '#3730a3', '#f59e0b']
        ];
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        time = t;
        const phase = (time % cycleMs) / cycleMs;
        const eased = 1 - Math.pow(1 - phase, 2);
        const sunY = rising
            ? canvas.height * (1.05 - eased * 0.75)
            : canvas.height * (0.3 + eased * 0.75);
        const sunX = canvas.width * 0.5 + Math.sin(phase * Math.PI) * canvas.width * 0.15;
        const from = skyStops[0];
        const to = skyStops[1];
        const mix = (a, b, f) => {
            const pa = parseInt(a.slice(1), 16);
            const pb = parseInt(b.slice(1), 16);
            const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
            const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
            const r = Math.round(ar + (br - ar) * f);
            const g = Math.round(ag + (bg - ag) * f);
            const b2 = Math.round(ab + (bb - ab) * f);
            return `rgb(${r},${g},${b2})`;
        };
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
        sky.addColorStop(0, mix(from[0], to[0], eased));
        sky.addColorStop(0.55, mix(from[1], to[1], eased));
        sky.addColorStop(1, mix(from[2], to[2], eased));
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
        const glowR = Math.min(canvas.width, canvas.height) * 0.35;
        const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowR);
        glow.addColorStop(0, 'rgba(255, 214, 140, 0.85)');
        glow.addColorStop(0.4, 'rgba(255, 170, 90, 0.35)');
        glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff4d6';
        ctx.beginPath();
        ctx.arc(sunX, sunY, glowR * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function makeFrostShard() {
    return {
        angle: Math.random() * Math.PI * 2,
        z: Math.random(),
        speed: Math.random() * 0.0035 + 0.0035,
        baseSize: Math.random() * 2.4 + 1.8,
        spin: (Math.random() - 0.5) * 0.03,
        rotation: Math.random() * Math.PI * 2,
        driftX: (Math.random() - 0.5) * 0.6,
        points: 5 + Math.floor(Math.random() * 2) // 5 or 6-pointed ice crystal
    };
}
function drawFrostShard(ctx, x, y, size, rotation, opacity, points) {
    if (opacity <= 0 || size <= 0)
        return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.strokeStyle = `rgba(224, 242, 255, ${opacity})`;
    ctx.lineWidth = Math.max(0.5, size * 0.1);
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
        const a = ((Math.PI * 2) / points) * i;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
        // small cross-branches for a crystalline look
        const bx = Math.cos(a) * size * 0.55;
        const by = Math.sin(a) * size * 0.55;
        const perp = a + Math.PI / 2;
        ctx.moveTo(bx - Math.cos(perp) * size * 0.18, by - Math.sin(perp) * size * 0.18);
        ctx.lineTo(bx + Math.cos(perp) * size * 0.18, by + Math.sin(perp) * size * 0.18);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity * 0.9})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.4, size * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
function renderFog(ctx, canvas, ctxBox) {
    const layers = [
        { count: 4, speed: 0.15, sizeMul: 0.55, alpha: 0.18, yBand: 0.35 },
        { count: 3, speed: 0.28, sizeMul: 0.75, alpha: 0.24, yBand: 0.6 },
        { count: 2, speed: 0.42, sizeMul: 1, alpha: 0.3, yBand: 0.85 }
    ];
    const blobs = [];
    layers.forEach((layer) => {
        for (let i = 0; i < layer.count; i++) {
            blobs.push({
                x: Math.random() * canvas.width,
                y: canvas.height * layer.yBand + (Math.random() - 0.5) * canvas.height * 0.15,
                r: (Math.random() * 80 + 120) * layer.sizeMul,
                speed: layer.speed + Math.random() * 0.08,
                alpha: layer.alpha,
                bob: Math.random() * 1000
            });
        }
    });
    const snow = [];
    for (let i = 0; i < 60; i++) {
        snow.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            r: Math.random() * 1.8 + 0.6,
            speed: Math.random() * 0.6 + 0.3,
            sway: Math.random() * 1000
        });
    }
    // Frost shards: 3D-ish ice crystals that fly outward from a central vanishing point
    // toward the viewer, growing and accelerating (a cinematic warp/zoom flurry) before
    // fading out past the edges of the frame and respawning near the center.
    const frostShards = [];
    for (let i = 0; i < 34; i++)
        frostShards.push(makeFrostShard());
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const y = b.y + Math.sin((t + b.bob) * 0.0006) * 8;
            const grad = ctx.createRadialGradient(b.x, y, 0, b.x, y, b.r);
            grad.addColorStop(0, `rgba(226, 232, 240, ${b.alpha})`);
            grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(b.x, y, b.r, 0, Math.PI * 2);
            ctx.fill();
            b.x += b.speed;
            if (b.x - b.r > canvas.width)
                b.x = -b.r;
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        for (let i = 0; i < snow.length; i++) {
            const s = snow[i];
            const sway = Math.sin((t + s.sway) * 0.001) * 12;
            ctx.beginPath();
            ctx.arc(s.x + sway, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
            s.y += s.speed;
            s.x += 0.35;
            if (s.y > canvas.height + 4) {
                s.y = -4;
                s.x = Math.random() * canvas.width;
            }
            if (s.x > canvas.width + 10)
                s.x = -10;
        }
        const cx = canvas.width * 0.5;
        const cy = canvas.height * 0.42;
        const maxR = Math.max(canvas.width, canvas.height) * 0.75;
        for (let i = 0; i < frostShards.length; i++) {
            const s = frostShards[i];
            s.z += s.speed;
            s.rotation += s.spin;
            if (s.z > 1) {
                const fresh = makeFrostShard();
                fresh.z = 0;
                frostShards[i] = fresh;
                continue;
            }
            const eased = s.z * s.z; // ease-in acceleration for the cinematic zoom-past feel
            const dist = eased * maxR;
            const x = cx + Math.cos(s.angle) * dist + s.driftX * s.z * 40;
            const y = cy + Math.sin(s.angle) * dist * 0.6;
            const size = s.baseSize * (0.3 + eased * 3.4);
            const fadeIn = Math.min(1, s.z / 0.15);
            const fadeOut = s.z > 0.82 ? Math.max(0, (1 - s.z) / 0.18) : 1;
            const opacity = Math.max(0, Math.min(1, fadeIn * fadeOut)) * 0.85;
            drawFrostShard(ctx, x, y, size, s.rotation, opacity, s.points);
        }
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function hexToRgba(hex, alpha) {
    const p = parseInt(hex.slice(1), 16);
    const r = (p >> 16) & 255;
    const g = (p >> 8) & 255;
    const b = p & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}
function makeLeaf(canvas) {
    const palette = ['#c2410c', '#ea580c', '#f59e0b', '#b91c1c', '#eab308', '#a16207'];
    return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        size: Math.random() * 7 + 6,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.05,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.02 + 0.012,
        speedY: Math.random() * 0.6 + 0.4,
        color: palette[Math.floor(Math.random() * palette.length)]
    };
}
function drawLeaf(ctx, x, y, size, rotation, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.85, -size * 0.15, 0, size);
    ctx.quadraticCurveTo(-size * 0.85, -size * 0.15, 0, -size);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.stroke();
    ctx.restore();
}
// Autumn: falling, swaying, tumbling leaves in warm palette — a seasonal counterpart to
// the winter fog/frost effect above, built on the same "reset when off-screen" pattern.
function renderAutumn(ctx, canvas, ctxBox) {
    const leaves = [];
    for (let i = 0; i < 42; i++)
        leaves.push(makeLeaf(canvas));
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < leaves.length; i++) {
            const l = leaves[i];
            l.swayPhase += l.swaySpeed;
            const x = l.x + Math.sin(l.swayPhase) * 18;
            drawLeaf(ctx, x, l.y, l.size, l.rotation, l.color);
            l.y += l.speedY;
            l.rotation += l.rotSpeed;
            if (l.y - l.size > canvas.height) {
                Object.assign(l, makeLeaf(canvas));
                l.y = -l.size * 2;
            }
        }
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function makeSparkle(canvas) {
    return {
        x: Math.random() * canvas.width,
        y: canvas.height * (0.55 + Math.random() * 0.45),
        r: Math.random() * 1.6 + 0.6,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.025 + 0.012
    };
}
function makeFirework(canvas, t) {
    const colors = ['#fbbf24', '#f472b6', '#f97316', '#a78bfa', '#34d399', '#facc15', '#f87171'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const cx = canvas.width * (0.15 + Math.random() * 0.7);
    const cy = canvas.height * (0.15 + Math.random() * 0.45);
    const count = 22 + Math.floor(Math.random() * 12);
    const particles = [];
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.15;
        const speed = Math.random() * 1.7 + 1.2;
        particles.push({ x: cx, y: cy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 1 });
    }
    return { particles, color, born: t };
}
// Indian festival (Diwali-style): warm ambient diya sparkle low in the frame plus
// periodic firework bursts in gold/magenta/orange, each burst's particles falling
// under light gravity and fading out as they go.
function renderFestival(ctx, canvas, ctxBox) {
    const sparkles = [];
    for (let i = 0; i < 46; i++)
        sparkles.push(makeSparkle(canvas));
    let fireworks = [];
    let nextBurstAt = performance.now() + 400;
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < sparkles.length; i++) {
            const s = sparkles[i];
            s.phase += s.speed;
            const opacity = 0.3 + Math.sin(s.phase) * 0.3;
            ctx.fillStyle = `rgba(255, 214, 130, ${Math.max(0, opacity)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
        if (t > nextBurstAt) {
            fireworks.push(makeFirework(canvas, t));
            nextBurstAt = t + 900 + Math.random() * 1400;
        }
        fireworks = fireworks.filter((fw) => t - fw.born < 1500);
        for (let i = 0; i < fireworks.length; i++) {
            const fw = fireworks[i];
            for (let j = 0; j < fw.particles.length; j++) {
                const p = fw.particles[j];
                if (p.life <= 0)
                    continue;
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.025;
                p.life -= 0.013;
                ctx.fillStyle = hexToRgba(fw.color, p.life);
                ctx.beginPath();
                ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function makeSnowflake(canvas) {
    return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2 + 1,
        speed: Math.random() * 0.7 + 0.4,
        sway: Math.random() * 1000
    };
}
function drawSantaSleigh(ctx, x, y, scale, t, dir = 1) {
    ctx.save();
    ctx.translate(x, y);
    // Reindeer are drawn at negative local x (see `ox` below) and the sleigh body at
    // positive local x. For rightward travel (dir=1) a negative x-scale mirrors the whole
    // rig so the reindeer lead ahead of the sleigh instead of trailing behind it (which
    // read as the cart dragging the reindeer). For the leftward return trip (dir=-1) the
    // sign flips back so the reindeer still lead in the direction actually being traveled.
    ctx.scale(-scale * dir, scale);
    const reindeerCount = 3;
    const bodyColor = 'rgba(20, 20, 30, 0.85)';
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = bodyColor;
    // Rein lines from the sleigh front back to each reindeer's neck, drawn first so the
    // reindeer/sleigh bodies render on top of them.
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < reindeerCount; i++) {
        const ox = -40 - i * 34;
        const bob = Math.sin(t * 0.012 + i * 1.1) * 2.5;
        ctx.moveTo(10, -8);
        ctx.lineTo(ox - 8, -4 + bob);
    }
    ctx.stroke();
    for (let i = 0; i < reindeerCount; i++) {
        const ox = -40 - i * 34;
        const bob = Math.sin(t * 0.012 + i * 1.1) * 2.5;
        const legSwing = Math.sin(t * 0.022 + i * 1.3) * 8;
        const isLeader = i === reindeerCount - 1;
        ctx.fillStyle = bodyColor;
        // running legs (galloping — front/back pairs swing opposite directions)
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox - 8, 6 + bob);
        ctx.lineTo(ox - 8 + legSwing, 15 + bob);
        ctx.moveTo(ox + 8, 6 + bob);
        ctx.lineTo(ox + 8 - legSwing, 15 + bob);
        ctx.stroke();
        // body
        ctx.beginPath();
        ctx.ellipse(ox, bob, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // head — on the far side of the body from the sleigh, so the reindeer faces the
        // direction of travel instead of looking back at the sleigh it's pulling.
        ctx.beginPath();
        ctx.ellipse(ox - 13, -4 + bob, 5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        // branching antlers
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(ox - 15, -8 + bob);
        ctx.lineTo(ox - 19, -15 + bob);
        ctx.moveTo(ox - 17, -12 + bob);
        ctx.lineTo(ox - 21, -12 + bob);
        ctx.moveTo(ox - 12, -8 + bob);
        ctx.lineTo(ox - 8, -15 + bob);
        ctx.moveTo(ox - 10, -12 + bob);
        ctx.lineTo(ox - 6, -12 + bob);
        ctx.stroke();
        if (isLeader) {
            // Rudolph's glowing red nose leads the pack
            const glow = ctx.createRadialGradient(ox - 18, -3 + bob, 0, ox - 18, -3 + bob, 6);
            const pulse = 0.6 + Math.sin(t * 0.01) * 0.4;
            glow.addColorStop(0, `rgba(255, 80, 60, ${0.9 * pulse})`);
            glow.addColorStop(1, 'rgba(255, 80, 60, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(ox - 18, -3 + bob, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 90, 70, 0.95)';
            ctx.beginPath();
            ctx.arc(ox - 18, -3 + bob, 1.6, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(34, -6);
    ctx.quadraticCurveTo(40, -6, 40, 2);
    ctx.lineTo(40, 8);
    ctx.lineTo(6, 8);
    ctx.quadraticCurveTo(2, 8, 4, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
    ctx.beginPath();
    ctx.arc(22, -10, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(22, -15, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
function makeCapPeek(canvas, t) {
    const edges = ['top', 'left', 'right', 'bottom'];
    return {
        edge: edges[Math.floor(Math.random() * edges.length)],
        pos: 0.12 + Math.random() * 0.76,
        changeAt: t + 2500 + Math.random() * 5000,
        phase: 'hidden'
    };
}
// Draws a peeking Santa hat: a red triangular cap with white fur trim and pom-pom,
// oriented to "poke in" from whichever edge it's currently hiding at, with a soft warm
// glow behind it that pulses while it's visible. `t` drives the pulse animation.
function drawPeekingCap(ctx, x, y, edgeAngle, reveal, t) {
    if (reveal <= 0.01)
        return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(edgeAngle);
    const s = 0.8 + reveal * 0.65;
    ctx.scale(s, s);
    const pulse = 0.65 + Math.sin(t * 0.006) * 0.35;
    const glowAlpha = Math.max(0, Math.min(1, reveal)) * pulse * 0.75;
    if (glowAlpha > 0.01) {
        const glow = ctx.createRadialGradient(0, -2, 0, 0, -2, 42);
        glow.addColorStop(0, `rgba(255, 214, 130, ${glowAlpha})`);
        glow.addColorStop(0.55, `rgba(255, 180, 90, ${glowAlpha * 0.5})`);
        glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -2, 42, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, reveal * 1.3));
    ctx.fillStyle = 'rgba(190, 24, 24, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(22, 16);
    ctx.quadraticCurveTo(10, -10, 26, -30);
    ctx.quadraticCurveTo(0, -14, -22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 24, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(27, -31, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
function makeCandy(canvas) {
    return {
        kind: Math.random() < 0.5 ? 'cane' : 'mint',
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        size: Math.random() * 5 + 8,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.015 + 0.008,
        speedY: Math.random() * 0.35 + 0.22
    };
}
function drawCandyCane(ctx, x, y, size, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const path = () => {
        ctx.beginPath();
        ctx.moveTo(0, size);
        ctx.lineTo(0, -size * 0.25);
        ctx.quadraticCurveTo(0, -size * 0.95, size * 0.55, -size * 0.95);
    };
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = size * 0.32;
    path();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.9)';
    ctx.lineWidth = size * 0.32;
    ctx.setLineDash([size * 0.24, size * 0.24]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
}
function drawMintCandy(ctx, x, y, size, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = size * 0.26;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.55, 0.3, Math.PI * 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.55, Math.PI * 1.3, Math.PI * 2.1);
    ctx.stroke();
    ctx.restore();
}
// Santa's winter flyby: twinkling string lights along the top edge, gentle snowfall
// mixed with tumbling candy canes and peppermints, a silhouette of Santa's sleigh +
// galloping reindeer crossing the frame every so often, and a playful "hide and seek"
// Santa cap that randomly peeks in from one of the four frame edges.
function renderSanta(ctx, canvas, ctxBox) {
    // This is the heaviest effect (sleigh + 3 reindeer, string lights, snow, a growing
    // candy trail, and an occasional cap glow), so it keeps its particle counts and frame
    // budget a bit tighter than the other renderers to avoid competing with things like a
    // parent SlidingBanner's autoplay transition.
    const snow = [];
    for (let i = 0; i < 40; i++)
        snow.push(makeSnowflake(canvas));
    const candies = [];
    for (let i = 0; i < 10; i++)
        candies.push(makeCandy(canvas));
    const lightColors = ['#ef4444', '#22c55e', '#facc15', '#3b82f6'];
    const lightCount = 14;
    const lights = [];
    for (let i = 0; i < lightCount; i++) {
        lights.push({ phase: Math.random() * Math.PI * 2, color: lightColors[i % lightColors.length] });
    }
    // 'out' = left-to-right pass across the upper band; 'return' = right-to-left pass back
    // through the bottom half of the banner, looping the flight instead of just vanishing
    // and reappearing at the start each time.
    let leg = 'idle';
    let legStart = performance.now() + 800;
    let lastDropAt = 0;
    const capInMs = 550;
    const capHoldMs = 1300;
    const capOutMs = 500;
    let cap = makeCapPeek(canvas, performance.now());
    cap.changeAt = performance.now() + 1200;
    let lastFrameT = 0;
    const animate = (t) => {
        // A slightly wider frame budget (~25fps) than the other effects, since this one
        // has meaningfully more per-frame draw work.
        if (t - lastFrameT < 40) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < lights.length; i++) {
            const lgt = lights[i];
            const x = lightCount > 1 ? (canvas.width / (lightCount - 1)) * i : canvas.width / 2;
            const y = 10 + Math.sin((x / canvas.width) * Math.PI) * 6;
            const twinkle = 0.5 + Math.sin(t * 0.004 + lgt.phase) * 0.5;
            ctx.fillStyle = hexToRgba(lgt.color, 0.4 + twinkle * 0.6);
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        // Snow shares one fillStyle, so it's drawn as a single path with one fill() call
        // instead of one beginPath()/fill() per flake.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        for (let i = 0; i < snow.length; i++) {
            const s = snow[i];
            const sway = Math.sin((t + s.sway) * 0.001) * 12;
            ctx.moveTo(s.x + sway + s.r, s.y);
            ctx.arc(s.x + sway, s.y, s.r, 0, Math.PI * 2);
            s.y += s.speed;
            s.x += 0.3;
            if (s.y > canvas.height + 4) {
                s.y = -4;
                s.x = Math.random() * canvas.width;
            }
            if (s.x > canvas.width + 10)
                s.x = -10;
        }
        ctx.fill();
        for (let i = 0; i < candies.length; i++) {
            const c = candies[i];
            c.swayPhase += c.swaySpeed;
            const x = c.x + Math.sin(c.swayPhase) * 16;
            if (c.kind === 'cane')
                drawCandyCane(ctx, x, c.y, c.size, c.rotation);
            else
                drawMintCandy(ctx, x, c.y, c.size, c.rotation);
            c.y += c.speedY;
            c.rotation += c.rotSpeed;
            if (c.y - c.size * 2 > canvas.height) {
                Object.assign(c, makeCandy(canvas));
                c.y = -c.size * 2;
            }
        }
        if (leg === 'idle' && t > legStart) {
            leg = 'out';
            legStart = t;
        }
        if (leg === 'out' || leg === 'return') {
            const dur = 5000;
            const progress = (t - legStart) / dur;
            if (progress > 1) {
                if (leg === 'out') {
                    leg = 'return';
                    legStart = t + 850;
                }
                else {
                    leg = 'idle';
                    legStart = t + 6000 + Math.random() * 6000;
                }
            }
            else {
                let x;
                let y;
                let dir;
                if (leg === 'out') {
                    dir = 1;
                    x = -60 + progress * (canvas.width + 160);
                    y = canvas.height * 0.18 + Math.sin(progress * Math.PI * 2) * 14;
                }
                else {
                    dir = -1;
                    x = canvas.width + 60 - progress * (canvas.width + 160);
                    y = canvas.height * 0.72 + Math.sin(progress * Math.PI * 2) * 16;
                }
                drawSantaSleigh(ctx, x, y, 1.3, t, dir);
                // Candy trail dropped behind the sleigh as it flies, on both legs of the trip.
                if (t - lastDropAt > 190 + Math.random() * 150) {
                    lastDropAt = t;
                    candies.push({
                        kind: Math.random() < 0.5 ? 'cane' : 'mint',
                        x: x + (Math.random() - 0.5) * 22 - dir * 30,
                        y: y + 12,
                        size: Math.random() * 5 + 8,
                        rotation: Math.random() * Math.PI * 2,
                        rotSpeed: (Math.random() - 0.5) * 0.05,
                        swayPhase: Math.random() * Math.PI * 2,
                        swaySpeed: Math.random() * 0.02 + 0.01,
                        speedY: Math.random() * 0.55 + 0.35
                    });
                    if (candies.length > 22)
                        candies.splice(0, candies.length - 22);
                }
            }
        }
        // Hide-and-seek Santa cap: pokes in from a random edge, holds briefly, then retreats,
        // then picks a fresh random edge/position for its next appearance.
        if (cap.phase === 'hidden' && t > cap.changeAt) {
            cap.phase = 'in';
            cap.changeAt = t + capInMs;
        }
        else if (cap.phase === 'in' && t > cap.changeAt) {
            cap.phase = 'hold';
            cap.changeAt = t + capHoldMs;
        }
        else if (cap.phase === 'hold' && t > cap.changeAt) {
            cap.phase = 'out';
            cap.changeAt = t + capOutMs;
        }
        else if (cap.phase === 'out' && t > cap.changeAt) {
            cap = makeCapPeek(canvas, t);
        }
        if (cap.phase !== 'hidden') {
            let reveal = 1;
            if (cap.phase === 'in')
                reveal = 1 - Math.max(0, (cap.changeAt - t) / capInMs);
            else if (cap.phase === 'out')
                reveal = Math.max(0, (cap.changeAt - t) / capOutMs);
            reveal = Math.max(0, Math.min(1, reveal));
            // hiddenOffset: fully outside the frame. shownOffset: how far past the edge the
            // cap pokes in once fully revealed (positive = into the visible frame).
            const hiddenOffset = -75;
            const shownOffset = 42;
            const offset = hiddenOffset + (shownOffset - hiddenOffset) * reveal;
            let cx = 0;
            let cy = 0;
            let angle = 0;
            if (cap.edge === 'top') {
                cx = canvas.width * cap.pos;
                cy = offset;
                angle = Math.PI; // tip points down, into the frame
            }
            else if (cap.edge === 'bottom') {
                cx = canvas.width * cap.pos;
                cy = canvas.height - offset;
                angle = 0; // upright, tip points up, into the frame
            }
            else if (cap.edge === 'left') {
                cx = offset;
                cy = canvas.height * cap.pos;
                angle = Math.PI * 0.5; // tip points right, into the frame
            }
            else {
                cx = canvas.width - offset;
                cy = canvas.height * cap.pos;
                angle = Math.PI * 1.5; // tip points left, into the frame
            }
            drawPeekingCap(ctx, cx, cy, angle, reveal, t);
        }
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
function makeFoamBlob() {
    return {
        u: Math.random(),
        vBand: Math.random(),
        driftSpeed: (Math.random() - 0.5) * 0.00012,
        stretchX: Math.random() * 1.8 + 1.5,
        size: Math.random() * 13 + 10,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.05 + 0.03
    };
}
function makeFoamFilament() {
    return {
        u: Math.random(),
        vBand: Math.random() * 0.65,
        len: Math.random() * 46 + 26,
        wiggle: Math.random() * 10 + 6,
        driftSpeed: (Math.random() - 0.5) * 0.00008,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.045 + 0.025
    };
}
// Sea waves, aerial view: the banner's own background image IS the seashore — this effect
// stays fully transparent everywhere except a thin band (~10% of the banner height) along
// the bottom edge, where a translucent sea-tinted wash breathes in and out with foam blobs
// and lacy filament streaks drifting across it, mimicking a top-down drone shot of the
// waterline lapping at the sand rather than a side-on shoreline illustration.
function renderSea(ctx, canvas, ctxBox) {
    const blobs = [];
    for (let i = 0; i < 40; i++)
        blobs.push(makeFoamBlob());
    const filaments = [];
    for (let i = 0; i < 26; i++)
        filaments.push(makeFoamFilament());
    let lastFrameT = 0;
    const animate = (t) => {
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Surge-and-retreat, tuned for an active sea rather than a gentle tide: two blended,
        // out-of-phase, non-harmonic cycles (~3.4s and ~2.6s) so waves don't fall into lockstep,
        // run through an asymmetric ease — quick surge in, slightly slower pull back — for a
        // punchier "wave arriving" feel instead of a slow, calm breathing motion.
        const cycle = (Math.sin(t * 0.0011) + Math.sin(t * 0.0014 + 1.4) * 0.6) / 1.6;
        const raw = (cycle + 1) / 2;
        const surge = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
        const crash = Math.max(0, surge - 0.72) / 0.28; // 0..1 burst right at peak surge
        const baseBand = Math.max(canvas.height * 0.1, 22);
        const bandHeight = baseBand * (0.62 + surge * 0.75);
        const bandTop = canvas.height - bandHeight;
        // Base sea-tint wash — transparent where it meets the banner image, deepening toward
        // the bottom edge of the frame. Slightly more saturated/opaque during a crash.
        const wash = ctx.createLinearGradient(0, bandTop, 0, canvas.height);
        wash.addColorStop(0, `rgba(64, 178, 196, ${0.03 + crash * 0.05})`);
        wash.addColorStop(0.3, `rgba(48, 156, 182, ${0.16 + crash * 0.1})`);
        wash.addColorStop(1, `rgba(24, 108, 140, ${0.32 + crash * 0.12})`);
        ctx.fillStyle = wash;
        ctx.fillRect(0, bandTop, canvas.width, bandHeight);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, bandTop, canvas.width, bandHeight);
        ctx.clip();
        // Aerial foam blobs: soft, horizontally-stretched glows scattered through the band,
        // biased toward its upper edge (closer to "shore") and drifting sideways.
        for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            b.u += b.driftSpeed;
            if (b.u < 0)
                b.u += 1;
            if (b.u > 1)
                b.u -= 1;
            b.phase += b.speed;
            const x = b.u * canvas.width;
            const y = bandTop + Math.pow(b.vBand, 1.5) * bandHeight;
            const pulse = 0.55 + Math.sin(b.phase) * 0.4;
            const opacity = Math.max(0, pulse) * (1 - b.vBand * 0.45) * (0.8 + crash * 0.5);
            if (opacity <= 0.02)
                continue;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(b.stretchX, 0.4);
            const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, b.size);
            glow.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
            glow.addColorStop(0.6, `rgba(255, 255, 255, ${opacity * 0.4})`);
            glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, b.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        // Lacy foam filaments: thin, gently wiggling white streaks that fake the branching
        // aerial foam texture without a full noise field.
        ctx.lineCap = 'round';
        for (let i = 0; i < filaments.length; i++) {
            const f = filaments[i];
            f.u += f.driftSpeed;
            if (f.u < 0)
                f.u += 1;
            if (f.u > 1)
                f.u -= 1;
            f.phase += f.speed;
            const cx = f.u * canvas.width;
            const cy = bandTop + f.vBand * bandHeight;
            const wig = Math.sin(f.phase) * f.wiggle;
            const opacity = (0.22 + Math.sin(f.phase * 1.3) * 0.16) * (0.85 + crash * 0.5);
            if (opacity <= 0.02)
                continue;
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, opacity)})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(cx - f.len / 2, cy);
            ctx.quadraticCurveTo(cx, cy + wig, cx + f.len / 2, cy);
            ctx.stroke();
        }
        ctx.restore();
        // A brighter foam edge right where the band meets the banner image above, flaring up
        // sharply during the crash burst so the wave reads as actively arriving, not idling.
        const edgeOpacity = 0.3 + surge * 0.35 + crash * 0.35;
        const edgeSpread = 8 + crash * 10;
        const edgeGrad = ctx.createLinearGradient(0, bandTop - edgeSpread, 0, bandTop + edgeSpread + 6);
        edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        edgeGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(1, edgeOpacity)})`);
        edgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, bandTop - edgeSpread, canvas.width, edgeSpread * 2 + 6);
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
// ── Highlight Effect: Banner Object Silhouette Detection + Slow Rainbow Backlight ──
// Identifies salient foreground subjects in the banner's cover-cropped image using a
// lightweight, dependency-free two-signal segmentation pass:
//   1. Row-interpolated left/right edge background color distance (handles gradient
//      and two-tone studio backdrops, and does NOT sample top/bottom center where
//      tall subjects like speakers or portraits touch the frame edge).
//   2. Smoothed Sobel texture/edge energy (separates textured foreground subjects
//      from smooth/bokeh studio backgrounds).
// From the resulting binary mask, the largest foreground component(s) are rendered
// as a soft, slowly rotating rainbow backlight & rim halo radiating outward from
// behind the object's exact silhouette (`destination-out` punches out the subject
// interior so the object pops cleanly off the background).
function extractCssUrl(bg) {
    if (!bg || bg === 'none')
        return null;
    const match = bg.match(/url\((['"]?)(.*?)\1\)/);
    return match && match[2] ? match[2] : null;
}
function findBannerImageUrl(canvas) {
    const parent = canvas.parentElement;
    if (!parent)
        return null;
    // 1. Direct sibling <img> (e.g. height="auto" Banner / TimerWidget)
    const imgs = parent.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
        const src = imgs[i].currentSrc || imgs[i].getAttribute('src');
        if (src)
            return src;
    }
    // 2. Active slide background in SlidingBanner
    const activeSlideBg = parent.querySelector('.cv-sliding-slide.active .cv-sliding-bg');
    if (activeSlideBg) {
        const slideUrl = extractCssUrl(activeSlideBg.style.backgroundImage) ||
            (typeof window !== 'undefined' && window.getComputedStyle ? extractCssUrl(window.getComputedStyle(activeSlideBg).backgroundImage) : null);
        if (slideUrl)
            return slideUrl;
    }
    // 3. Parent element inline or computed background-image
    const inlineUrl = extractCssUrl(parent.style.backgroundImage);
    if (inlineUrl)
        return inlineUrl;
    if (typeof window !== 'undefined' && window.getComputedStyle) {
        return extractCssUrl(window.getComputedStyle(parent).backgroundImage);
    }
    return null;
}
/**
 * Segments salient foreground objects from `imageData` into a binary pixel mask
 * (1 = foreground object, 0 = background). Uses left/right edge background
 * interpolation + smoothed Sobel texture energy, followed by morphological
 * closing and connected-component filtering.
 */
function rgbToLab(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const rl = rn > 0.04045 ? Math.pow((rn + 0.055) / 1.055, 2.4) : rn / 12.92;
    const gl = gn > 0.04045 ? Math.pow((gn + 0.055) / 1.055, 2.4) : gn / 12.92;
    const bl = bn > 0.04045 ? Math.pow((bn + 0.055) / 1.055, 2.4) : bn / 12.92;
    const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
    const y = (rl * 0.2126 + gl * 0.7152 + bl * 0.0722);
    const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
function otsuThreshold(values) {
    const bins = 64;
    const hist = new Uint32Array(bins);
    const n = values.length;
    for (let i = 0; i < n; i++) {
        const b = Math.max(0, Math.min(bins - 1, Math.floor(values[i] * (bins - 1))));
        hist[b]++;
    }
    let sum = 0;
    for (let i = 0; i < bins; i++)
        sum += i * hist[i];
    let sumB = 0, wB = 0, maxVar = -1, bestBin = Math.floor(bins * 0.45);
    for (let t = 0; t < bins; t++) {
        wB += hist[t];
        if (wB === 0)
            continue;
        const wF = n - wB;
        if (wF === 0)
            break;
        sumB += t * hist[t];
        const mB = sumB / wB;
        const mF = (sum - sumB) / wF;
        const between = wB * wF * (mB - mF) * (mB - mF);
        if (between > maxVar) {
            maxVar = between;
            bestBin = t;
        }
    }
    return bestBin / (bins - 1);
}
/**
 * Segments the single most prominent foreground object from `imageData` into a
 * binary pixel mask (1 = foreground, 0 = background) using:
 *   1. Perceptual CIE Lab color space + K=4 left/right border background clusters.
 *   2. Fast raster-scan Minimum Barrier Distance (MBD, Zhang et al. ICCV 2015)
 *      seeded from the left and right image borders.
 *   3. Otsu's automatic threshold + hole filling + single largest component.
 */
function segmentForegroundMask(imageData) {
    const { data, width: w, height: h } = imageData;
    if (w < 8 || h < 8)
        return null;
    const n = w * h;
    const L = new Float32Array(n);
    const A = new Float32Array(n);
    const B = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const p = i * 4;
        const lab = rgbToLab(data[p], data[p + 1], data[p + 2]);
        L[i] = lab[0];
        A[i] = lab[1];
        B[i] = lab[2];
    }
    // K=4 border background clusters from left & right outer 8% margins
    const margin = Math.max(2, Math.floor(w * 0.08));
    const bgSamples = [];
    for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < margin; x += 2) {
            const iL = y * w + x;
            bgSamples.push([L[iL], A[iL], B[iL]]);
            const iR = y * w + (w - 1 - x);
            bgSamples.push([L[iR], A[iR], B[iR]]);
        }
    }
    const K = Math.min(4, bgSamples.length);
    const centers = [];
    for (let k = 0; k < K; k++) {
        const idx = Math.floor((k * bgSamples.length) / K);
        centers.push([bgSamples[idx][0], bgSamples[idx][1], bgSamples[idx][2]]);
    }
    for (let iter = 0; iter < 6; iter++) {
        const sL = new Float64Array(K), sA = new Float64Array(K), sB = new Float64Array(K);
        const cnt = new Uint32Array(K);
        for (let i = 0; i < bgSamples.length; i++) {
            const s = bgSamples[i];
            let bestK = 0, bestD = Infinity;
            for (let k = 0; k < K; k++) {
                const d = (s[0] - centers[k][0]) ** 2 + (s[1] - centers[k][1]) ** 2 + (s[2] - centers[k][2]) ** 2;
                if (d < bestD) {
                    bestD = d;
                    bestK = k;
                }
            }
            sL[bestK] += s[0];
            sA[bestK] += s[1];
            sB[bestK] += s[2];
            cnt[bestK]++;
        }
        for (let k = 0; k < K; k++) {
            if (cnt[k] > 0)
                centers[k] = [sL[k] / cnt[k], sA[k] / cnt[k], sB[k] / cnt[k]];
        }
    }
    const bgDist = new Float32Array(n);
    let maxBgDist = 1;
    for (let i = 0; i < n; i++) {
        let minD = Infinity;
        for (let k = 0; k < K; k++) {
            const d = Math.hypot(L[i] - centers[k][0], A[i] - centers[k][1], B[i] - centers[k][2]);
            if (d < minD)
                minD = d;
        }
        bgDist[i] = minD;
        if (minD > maxBgDist)
            maxBgDist = minD;
    }
    if (maxBgDist < 12)
        return null;
    // Raster-scan Minimum Barrier Distance (MBD) seeded from left & right edges
    const INF = 1e6;
    const dist = new Float32Array(n).fill(INF);
    const minL = new Float32Array(n), maxL = new Float32Array(n);
    const minA = new Float32Array(n), maxA = new Float32Array(n);
    const minB = new Float32Array(n), maxB = new Float32Array(n);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            minL[i] = maxL[i] = L[i];
            minA[i] = maxA[i] = A[i];
            minB[i] = maxB[i] = B[i];
            if (x === 0 || x === w - 1)
                dist[i] = 0;
        }
    }
    const relax = (cur, nb) => {
        if (dist[nb] >= dist[cur])
            return;
        const nMinL = Math.min(minL[nb], L[cur]), nMaxL = Math.max(maxL[nb], L[cur]);
        const nMinA = Math.min(minA[nb], A[cur]), nMaxA = Math.max(maxA[nb], A[cur]);
        const nMinB = Math.min(minB[nb], B[cur]), nMaxB = Math.max(maxB[nb], B[cur]);
        const d = (nMaxL - nMinL) + (nMaxA - nMinA) + (nMaxB - nMinB);
        if (d < dist[cur]) {
            dist[cur] = d;
            minL[cur] = nMinL;
            maxL[cur] = nMaxL;
            minA[cur] = nMinA;
            maxA[cur] = nMaxA;
            minB[cur] = nMinB;
            maxB[cur] = nMaxB;
        }
    };
    for (let pass = 0; pass < 3; pass++) {
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = y * w + x;
                if (x > 0)
                    relax(i, i - 1);
                if (y > 0)
                    relax(i, i - w);
            }
        }
        for (let y = h - 1; y >= 0; y--) {
            for (let x = w - 1; x >= 0; x--) {
                const i = y * w + x;
                if (x < w - 1)
                    relax(i, i + 1);
                if (y < h - 1)
                    relax(i, i + w);
            }
        }
    }
    let maxMbd = 1;
    for (let i = 0; i < n; i++) {
        if (dist[i] < INF && dist[i] > maxMbd)
            maxMbd = dist[i];
    }
    // Local texture / gradient energy (Sobel on L* smoothed over 3x3) so rim-lit
    // or specular highlights on textured objects (e.g. speaker mesh, fabric, hair)
    // are still distinguished from smooth studio walls / out-of-focus backgrounds.
    const grad = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            const gx = -L[i - w - 1] + L[i - w + 1] -
                2 * L[i - 1] + 2 * L[i + 1] -
                L[i + w - 1] + L[i + w + 1];
            const gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] +
                L[i + w - 1] + 2 * L[i + w] + L[i + w + 1];
            grad[i] = Math.hypot(gx, gy);
        }
    }
    const tex = new Float32Array(n);
    let maxTex = 1;
    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            const avg = (grad[i - w - 1] + grad[i - w] + grad[i - w + 1] +
                grad[i - 1] + grad[i] + grad[i + 1] +
                grad[i + w - 1] + grad[i + w] + grad[i + w + 1]) / 9;
            tex[i] = avg;
            if (avg > maxTex)
                maxTex = avg;
        }
    }
    const borderTexSamples = [];
    for (let y = 1; y < h - 1; y += 2) {
        for (let x = 1; x < margin; x += 2) {
            borderTexSamples.push(tex[y * w + x]);
            borderTexSamples.push(tex[y * w + (w - 1 - x)]);
        }
    }
    borderTexSamples.sort((a, b) => a - b);
    const bgTex75 = borderTexSamples.length > 0
        ? borderTexSamples[Math.floor(borderTexSamples.length * 0.75)]
        : 0;
    const useTextureBoost = maxTex > 14 && bgTex75 < maxTex * 0.35;
    const texNorm = new Float32Array(n);
    if (useTextureBoost) {
        const texFloor = bgTex75 * 1.45;
        const texDenom = Math.max(1, maxTex - texFloor);
        for (let i = 0; i < n; i++) {
            texNorm[i] = Math.min(1, Math.max(0, (tex[i] - texFloor) / texDenom));
        }
    }
    const saliency = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const mNorm = dist[i] < INF ? dist[i] / maxMbd : 0;
        const cNorm = bgDist[i] / maxBgDist;
        const base = mNorm * 0.55 + cNorm * 0.45;
        saliency[i] = useTextureBoost
            ? Math.min(1, base + texNorm[i] * 0.28)
            : Math.min(1, base);
    }
    const threshold = Math.max(0.22, otsuThreshold(saliency));
    const rawMask = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
        if (saliency[i] >= threshold)
            rawMask[i] = 1;
    }
    const dilate = (src, r) => {
        const out = new Uint8Array(n);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let hit = 0;
                const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
                const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
                for (let ky = y0; ky <= y1 && !hit; ky++) {
                    for (let kx = x0; kx <= x1; kx++) {
                        if (src[ky * w + kx]) {
                            hit = 1;
                            break;
                        }
                    }
                }
                out[y * w + x] = hit;
            }
        }
        return out;
    };
    const erode = (src, r) => {
        const out = new Uint8Array(n);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let all = 1;
                const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
                const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
                for (let ky = y0; ky <= y1 && all; ky++) {
                    for (let kx = x0; kx <= x1; kx++) {
                        if (!src[ky * w + kx]) {
                            all = 0;
                            break;
                        }
                    }
                }
                out[y * w + x] = all;
            }
        }
        return out;
    };
    const cleaned = erode(dilate(dilate(erode(rawMask, 1), 1), 2), 2);
    // Pick single most prominent connected foreground object
    const visited = new Uint8Array(n);
    let bestPixels = [];
    let bestWeight = -1;
    for (let start = 0; start < n; start++) {
        if (!cleaned[start] || visited[start])
            continue;
        const pixels = [];
        const stack = [start];
        visited[start] = 1;
        let sumX = 0, sumS = 0;
        while (stack.length) {
            const idx = stack.pop();
            pixels.push(idx);
            const x = idx % w, y = Math.floor(idx / w);
            sumX += x;
            sumS += saliency[idx];
            if (x > 0 && cleaned[idx - 1] && !visited[idx - 1]) {
                visited[idx - 1] = 1;
                stack.push(idx - 1);
            }
            if (x < w - 1 && cleaned[idx + 1] && !visited[idx + 1]) {
                visited[idx + 1] = 1;
                stack.push(idx + 1);
            }
            if (y > 0 && cleaned[idx - w] && !visited[idx - w]) {
                visited[idx - w] = 1;
                stack.push(idx - w);
            }
            if (y < h - 1 && cleaned[idx + w] && !visited[idx + w]) {
                visited[idx + w] = 1;
                stack.push(idx + w);
            }
        }
        const areaRatio = pixels.length / n;
        if (areaRatio < 0.015 || areaRatio > 0.78)
            continue;
        const cx = sumX / pixels.length / w;
        const centerBias = 1.25 - Math.abs(cx - 0.5);
        const weight = (sumS / pixels.length) * Math.sqrt(areaRatio) * centerBias;
        if (weight > bestWeight) {
            bestWeight = weight;
            bestPixels = pixels;
        }
    }
    if (bestPixels.length === 0)
        return null;
    let finalMask = new Uint8Array(n);
    for (let i = 0; i < bestPixels.length; i++)
        finalMask[bestPixels[i]] = 1;
    // Texture-only bounded growing from the primary object core: absorbs rim-lit
    // or specular highlights on textured objects (e.g. speaker mesh) without ever
    // leaking into smooth walls, sky, or sand (where texNorm is ~0).
    if (useTextureBoost) {
        const maxGrowSteps = Math.max(4, Math.round(Math.min(w, h) * 0.07));
        const growDist = new Int16Array(n).fill(-1);
        const growQueue = [];
        for (let i = 0; i < bestPixels.length; i++) {
            const idx = bestPixels[i];
            growDist[idx] = 0;
            const x = idx % w, y = Math.floor(idx / w);
            if ((x > 0 && !finalMask[idx - 1]) ||
                (x < w - 1 && !finalMask[idx + 1]) ||
                (y > 0 && !finalMask[idx - w]) ||
                (y < h - 1 && !finalMask[idx + w])) {
                growQueue.push(idx);
            }
        }
        let qHead = 0;
        const tryGrow = (nb, nextStep) => {
            if (finalMask[nb] || growDist[nb] >= 0 || nextStep > maxGrowSteps)
                return;
            if (texNorm[nb] >= 0.34) {
                finalMask[nb] = 1;
                growDist[nb] = nextStep;
                growQueue.push(nb);
            }
        };
        while (qHead < growQueue.length) {
            const idx = growQueue[qHead++];
            const nextStep = growDist[idx] + 1;
            const x = idx % w, y = Math.floor(idx / w);
            if (x > 0)
                tryGrow(idx - 1, nextStep);
            if (x < w - 1)
                tryGrow(idx + 1, nextStep);
            if (y > 0)
                tryGrow(idx - w, nextStep);
            if (y < h - 1)
                tryGrow(idx + w, nextStep);
        }
        // Trim the 1px dilation halo introduced by the 3x3 texture box filter
        finalMask = erode(finalMask, 1);
    }
    // Seal interior holes via border flood-fill
    const exterior = new Uint8Array(n);
    const bgStack = [];
    const pushBg = (idx) => {
        if (!finalMask[idx] && !exterior[idx]) {
            exterior[idx] = 1;
            bgStack.push(idx);
        }
    };
    for (let x = 0; x < w; x++) {
        pushBg(x);
        pushBg((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
        pushBg(y * w);
        pushBg(y * w + (w - 1));
    }
    while (bgStack.length) {
        const idx = bgStack.pop();
        const x = idx % w, y = Math.floor(idx / w);
        if (x > 0)
            pushBg(idx - 1);
        if (x < w - 1)
            pushBg(idx + 1);
        if (y > 0)
            pushBg(idx - w);
        if (y < h - 1)
            pushBg(idx + w);
    }
    for (let i = 0; i < n; i++) {
        if (!exterior[i])
            finalMask[i] = 1;
    }
    return finalMask;
}
export function detectHighlightRegionsFromImageData(imageData) {
    const mask = segmentForegroundMask(imageData);
    if (!mask)
        return [];
    const { width: w, height: h } = imageData;
    const visited = new Uint8Array(w * h);
    const regions = [];
    for (let start = 0; start < mask.length; start++) {
        if (!mask[start] || visited[start])
            continue;
        let minX = w, maxX = 0, minY = h, maxY = 0, count = 0;
        const stack = [start];
        visited[start] = 1;
        while (stack.length) {
            const idx = stack.pop();
            const x = idx % w, y = Math.floor(idx / w);
            if (x < minX)
                minX = x;
            if (x > maxX)
                maxX = x;
            if (y < minY)
                minY = y;
            if (y > maxY)
                maxY = y;
            count++;
            if (x > 0 && mask[idx - 1] && !visited[idx - 1]) {
                visited[idx - 1] = 1;
                stack.push(idx - 1);
            }
            if (x < w - 1 && mask[idx + 1] && !visited[idx + 1]) {
                visited[idx + 1] = 1;
                stack.push(idx + 1);
            }
            if (y > 0 && mask[idx - w] && !visited[idx - w]) {
                visited[idx - w] = 1;
                stack.push(idx - w);
            }
            if (y < h - 1 && mask[idx + w] && !visited[idx + w]) {
                visited[idx + w] = 1;
                stack.push(idx + w);
            }
        }
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const fillRatio = count / (bw * bh);
        regions.push({
            shape: fillRatio < 0.84 ? 'oval' : 'rect',
            x: minX / w,
            y: minY / h,
            width: bw / w,
            height: bh / h
        });
    }
    return regions;
}
const HIGHLIGHT_PALETTES = {
    rainbow: [
        [0, '#ff2a85'],
        [0.16, '#ff8a00'],
        [0.33, '#ffe14d'],
        [0.5, '#00f5a0'],
        [0.67, '#00d2ff'],
        [0.83, '#8b5cf6'],
        [1, '#ff2a85']
    ],
    white: [
        [0, 'rgba(255, 255, 255, 0.98)'],
        [0.25, 'rgba(226, 232, 240, 0.55)'],
        [0.5, 'rgba(255, 255, 255, 1)'],
        [0.75, 'rgba(203, 213, 225, 0.45)'],
        [1, 'rgba(255, 255, 255, 0.98)']
    ],
    blue: [
        [0, '#0ea5e9'],
        [0.2, '#38bdf8'],
        [0.4, '#7dd3fc'],
        [0.65, '#2563eb'],
        [0.85, '#06b6d4'],
        [1, '#0ea5e9']
    ],
    warm: [
        [0, '#f59e0b'],
        [0.2, '#fbbf24'],
        [0.42, '#fde68a'],
        [0.68, '#f97316'],
        [0.85, '#fb7185'],
        [1, '#f59e0b']
    ]
};
function makeRotatingRainbowStroke(ctx, cx, cy, radius, angle, style = 'rainbow') {
    const stops = HIGHLIGHT_PALETTES[style] || HIGHLIGHT_PALETTES.rainbow;
    if (typeof ctx.createConicGradient === 'function') {
        const grad = ctx.createConicGradient(angle, cx, cy);
        for (let i = 0; i < stops.length; i++)
            grad.addColorStop(stops[i][0], stops[i][1]);
        return grad;
    }
    if (typeof ctx.createLinearGradient === 'function') {
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius;
        const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        for (let i = 0; i < stops.length; i++)
            grad.addColorStop(stops[i][0], stops[i][1]);
        return grad;
    }
    return stops[0][1];
}
/**
 * Draws an image into `ctx` using the exact same `cover` crop as CSS
 * `background-size: cover; background-position: center`, so mask coordinates
 * line up pixel-for-pixel with the banner background.
 */
function drawCoverImage(ctx, img, targetW, targetH) {
    const imgW = img.naturalWidth || img.width || targetW;
    const imgH = img.naturalHeight || img.height || targetH;
    const imgRatio = imgW / imgH;
    const targetRatio = targetW / targetH;
    let sx = 0, sy = 0, sw = imgW, sh = imgH;
    if (imgRatio > targetRatio) {
        sw = imgH * targetRatio;
        sx = (imgW - sw) / 2;
    }
    else {
        sh = imgW / targetRatio;
        sy = (imgH - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}
function computeColorGradientMap(imageData) {
    const { data, width: w, height: h } = imageData;
    const n = w * h;
    const g = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            let sumSq = 0;
            for (let c = 0; c < 3; c++) {
                const tl = data[(i - w - 1) * 4 + c];
                const tc = data[(i - w) * 4 + c];
                const tr = data[(i - w + 1) * 4 + c];
                const ml = data[(i - 1) * 4 + c];
                const mr = data[(i + 1) * 4 + c];
                const bl = data[(i + w - 1) * 4 + c];
                const bc = data[(i + w) * 4 + c];
                const br = data[(i + w + 1) * 4 + c];
                const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
                const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
                sumSq += gx * gx + gy * gy;
            }
            g[i] = Math.sqrt(sumSq) * 0.25;
        }
    }
    return g;
}
/**
 * Traces the outer boundary of `mask` (excluding segments that lie directly on
 * the outer canvas border, so a cropped subject like a tall speaker yields clean
 * open left/right silhouette edges while a fully enclosed object yields a closed
 * loop), snaps non-border vertices onto the strongest local color-edge ridge in
 * `gradMap` for sub-pixel accuracy, AND traces the matching closed interior
 * silhouette loop(s) so inward glow bleed is cleanly punched out via `destination-out`.
 */
function traceSmoothObjectEdges(mask, w, h, gradMap) {
    const inMask = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
    const edgeSegs = [];
    const fullSegs = [];
    let sumX = 0, sumY = 0, count = 0;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!inMask(x, y))
                continue;
            sumX += x + 0.5;
            sumY += y + 0.5;
            count++;
            if (!inMask(x, y - 1)) {
                const s = { x1: x, y1: y, x2: x + 1, y2: y };
                fullSegs.push(s);
                if (y > 0)
                    edgeSegs.push(s);
            }
            if (!inMask(x + 1, y)) {
                const s = { x1: x + 1, y1: y, x2: x + 1, y2: y + 1 };
                fullSegs.push(s);
                if (x < w - 1)
                    edgeSegs.push(s);
            }
            if (!inMask(x, y + 1)) {
                const s = { x1: x + 1, y1: y + 1, x2: x, y2: y + 1 };
                fullSegs.push(s);
                if (y < h - 1)
                    edgeSegs.push(s);
            }
            if (!inMask(x - 1, y)) {
                const s = { x1: x, y1: y + 1, x2: x, y2: y };
                fullSegs.push(s);
                if (x > 0)
                    edgeSegs.push(s);
            }
        }
    }
    if (edgeSegs.length === 0 || count === 0)
        return null;
    const chainSegs = (segs) => {
        const vKey = (x, y) => x * (h + 1) + y;
        const outMap = new Map();
        const inDeg = new Map();
        for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            const k1 = vKey(s.x1, s.y1);
            const k2 = vKey(s.x2, s.y2);
            let arr = outMap.get(k1);
            if (!arr) {
                arr = [];
                outMap.set(k1, arr);
            }
            arr.push(i);
            inDeg.set(k2, (inDeg.get(k2) || 0) + 1);
        }
        const used = new Uint8Array(segs.length);
        const chains = [];
        const walkFrom = (startSegIdx) => {
            const first = segs[startSegIdx];
            const pts = [{ x: first.x1, y: first.y1 }];
            let curIdx = startSegIdx;
            let guard = 0;
            while (guard++ < segs.length + 2) {
                used[curIdx] = 1;
                const cur = segs[curIdx];
                pts.push({ x: cur.x2, y: cur.y2 });
                if (cur.x2 === first.x1 && cur.y2 === first.y1) {
                    pts.pop();
                    return { pts, closed: true };
                }
                const nextList = outMap.get(vKey(cur.x2, cur.y2));
                let nextIdx = -1;
                if (nextList) {
                    for (let k = 0; k < nextList.length; k++) {
                        if (!used[nextList[k]]) {
                            nextIdx = nextList[k];
                            break;
                        }
                    }
                }
                if (nextIdx === -1)
                    break;
                curIdx = nextIdx;
            }
            return { pts, closed: false };
        };
        for (let i = 0; i < segs.length; i++) {
            if (used[i])
                continue;
            if ((inDeg.get(vKey(segs[i].x1, segs[i].y1)) || 0) === 0) {
                chains.push(walkFrom(i));
            }
        }
        for (let i = 0; i < segs.length; i++) {
            if (used[i])
                continue;
            chains.push(walkFrom(i));
        }
        return chains;
    };
    // Active-contour edge snapping: pull each non-border contour vertex along its
    // local normal onto the strongest physical color-edge ridge in gradMap so the
    // glow kisses the exact object boundary with zero gap or background bulge.
    const sampleGrad = (fx, fy) => {
        if (!gradMap)
            return 0;
        const x0 = Math.max(0, Math.min(w - 2, Math.floor(fx)));
        const y0 = Math.max(0, Math.min(h - 2, Math.floor(fy)));
        const tx = Math.max(0, Math.min(1, fx - x0));
        const ty = Math.max(0, Math.min(1, fy - y0));
        const i00 = y0 * w + x0;
        const top = gradMap[i00] * (1 - tx) + gradMap[i00 + 1] * tx;
        const bot = gradMap[i00 + w] * (1 - tx) + gradMap[i00 + w + 1] * tx;
        return top * (1 - ty) + bot * ty;
    };
    const snapAndSmoothChain = (pts, closed) => {
        const step = pts.length > 60 ? 3 : pts.length > 24 ? 2 : 1;
        let cur = [];
        for (let i = 0; i < pts.length; i += step)
            cur.push({ x: pts[i].x, y: pts[i].y });
        if (!closed && pts.length > 1) {
            const last = pts[pts.length - 1];
            const prev = cur[cur.length - 1];
            if (prev.x !== last.x || prev.y !== last.y)
                cur.push({ x: last.x, y: last.y });
        }
        if (cur.length < 3)
            return cur;
        if (gradMap && cur.length >= 6) {
            const m = cur.length;
            const snapped = cur.map((p) => ({ x: p.x, y: p.y }));
            const maxSearch = 5;
            for (let i = 0; i < m; i++) {
                const p = cur[i];
                // Keep vertices pinned on the image frame border untouched
                if (p.x <= 1 || p.x >= w - 1 || p.y <= 1 || p.y >= h - 1)
                    continue;
                const iPrev = closed ? (i - 2 + m) % m : Math.max(0, i - 2);
                const iNext = closed ? (i + 2) % m : Math.min(m - 1, i + 2);
                const tx = cur[iNext].x - cur[iPrev].x;
                const ty = cur[iNext].y - cur[iPrev].y;
                const tLen = Math.hypot(tx, ty);
                if (tLen < 0.01)
                    continue;
                const nx = -ty / tLen;
                const ny = tx / tLen;
                let bestD = 0;
                let bestScore = sampleGrad(p.x, p.y);
                let peakGrad = bestScore;
                for (let d = -maxSearch; d <= maxSearch; d += 0.5) {
                    const sx = p.x + nx * d;
                    const sy = p.y + ny * d;
                    if (sx < 1 || sx > w - 2 || sy < 1 || sy > h - 2)
                        continue;
                    const gVal = sampleGrad(sx, sy);
                    const score = gVal * (1 - 0.045 * Math.abs(d));
                    if (score > bestScore) {
                        bestScore = score;
                        bestD = d;
                        peakGrad = gVal;
                    }
                }
                if (peakGrad > 10) {
                    snapped[i] = { x: p.x + nx * bestD, y: p.y + ny * bestD };
                }
            }
            // 3 passes of gentle Laplacian smoothing along non-border vertices to remove jitter
            cur = snapped;
            for (let pass = 0; pass < 3; pass++) {
                const next = cur.map((p) => ({ x: p.x, y: p.y }));
                for (let i = 0; i < m; i++) {
                    const p = cur[i];
                    if (p.x <= 1 || p.x >= w - 1 || p.y <= 1 || p.y >= h - 1)
                        continue;
                    if (!closed && (i === 0 || i === m - 1))
                        continue;
                    const prev = cur[(i - 1 + m) % m];
                    const nxt = cur[(i + 1) % m];
                    next[i] = {
                        x: prev.x * 0.25 + p.x * 0.5 + nxt.x * 0.25,
                        y: prev.y * 0.25 + p.y * 0.5 + nxt.y * 0.25
                    };
                }
                cur = next;
            }
        }
        for (let iter = 0; iter < 3; iter++) {
            const next = [];
            if (closed) {
                for (let i = 0; i < cur.length; i++) {
                    const a = cur[i];
                    const b = cur[(i + 1) % cur.length];
                    next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
                    next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
                }
            }
            else {
                next.push(cur[0]);
                for (let i = 0; i < cur.length - 1; i++) {
                    const a = cur[i];
                    const b = cur[i + 1];
                    next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
                    next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
                }
                next.push(cur[cur.length - 1]);
            }
            cur = next;
        }
        return cur;
    };
    const minLen = Math.max(16, Math.min(w, h) * 0.22);
    const contours = [];
    for (const ch of chainSegs(edgeSegs)) {
        if (ch.pts.length < minLen)
            continue;
        contours.push({
            closed: ch.closed,
            points: snapAndSmoothChain(ch.pts, ch.closed).map((p) => ({ x: p.x / w, y: p.y / h }))
        });
    }
    if (contours.length === 0)
        return null;
    const cutoutLoops = [];
    for (const ch of chainSegs(fullSegs)) {
        if (!ch.closed || ch.pts.length < minLen)
            continue;
        cutoutLoops.push({
            closed: true,
            points: snapAndSmoothChain(ch.pts, true).map((p) => ({ x: p.x / w, y: p.y / h }))
        });
    }
    return {
        contours,
        cutoutLoops,
        cx: sumX / count / w,
        cy: sumY / count / h
    };
}
function buildEdgeModelFromImage(img, aspectW, aspectH) {
    if (typeof document === 'undefined')
        return null;
    const ratio = aspectW > 0 && aspectH > 0 ? aspectW / aspectH : 16 / 9;
    const mw = 360;
    const mh = Math.max(96, Math.min(360, Math.round(mw / ratio)));
    const off = document.createElement('canvas');
    off.width = mw;
    off.height = mh;
    const offCtx = off.getContext('2d', { willReadFrequently: true });
    if (!offCtx)
        return null;
    drawCoverImage(offCtx, img, mw, mh);
    const imgData = offCtx.getImageData(0, 0, mw, mh);
    const mask = segmentForegroundMask(imgData);
    if (!mask)
        return null;
    const gradMap = computeColorGradientMap(imgData);
    return traceSmoothObjectEdges(mask, mw, mh, gradMap);
}
function traceSmoothCurveOnCtx(ctx, contour, w, h) {
    const pts = contour.points;
    if (pts.length < 2)
        return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    for (let i = 1; i < pts.length - 1; i++) {
        const xc = ((pts[i].x + pts[i + 1].x) * 0.5) * w;
        const yc = ((pts[i].y + pts[i + 1].y) * 0.5) * h;
        ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, xc, yc);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x * w, last.y * h);
    if (contour.closed)
        ctx.closePath();
}
function renderHighlight(ctx, canvas, ctxBox, glowStyle = 'rainbow') {
    let edgeModel = null;
    let loadedImg = null;
    let lastBuiltRatio = 0;
    let stopped = false;
    const rebuildEdgesIfNeeded = (w, h) => {
        if (!loadedImg || w < 20 || h < 20)
            return;
        const ratio = w / h;
        if (edgeModel && Math.abs(ratio - lastBuiltRatio) < 0.08)
            return;
        try {
            const built = buildEdgeModelFromImage(loadedImg, w, h);
            if (built) {
                edgeModel = built;
                lastBuiltRatio = ratio;
            }
        }
        catch {
            // Cross-origin image without CORS headers — fall back to smooth ambient side glow.
        }
    };
    // Asynchronously load banner image to detect its foreground object edges
    const imageUrl = findBannerImageUrl(canvas);
    if (imageUrl && typeof Image !== 'undefined' && typeof document !== 'undefined') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (stopped)
                return;
            loadedImg = img;
            rebuildEdgesIfNeeded(canvas.width || 600, canvas.height || 300);
        };
        img.src = imageUrl;
    }
    const prefersReducedMotion = typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastFrameT = 0;
    const drawFrame = (t) => {
        const w = canvas.width || 300;
        const h = canvas.height || 150;
        ctx.clearRect(0, 0, w, h);
        if (loadedImg)
            rebuildEdgesIfNeeded(w, h);
        // Slow, silky rotation (~15.7 seconds per full 360° cycle) & gentle 6s breathing
        const angle = t * 0.0004;
        const breathe = 0.5 + 0.5 * Math.sin(t * 0.001);
        if (edgeModel && edgeModel.contours.length > 0) {
            const cx = edgeModel.cx * w;
            const cy = edgeModel.cy * h;
            const radius = Math.max(w, h) * 0.6;
            const rainbow = makeRotatingRainbowStroke(ctx, cx, cy, radius, angle, glowStyle);
            if (typeof ctx.save === 'function')
                ctx.save();
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.strokeStyle = rainbow;
            // Pure soft edge-glow layers starting directly from the object's edge
            // (no hard unblurred line): wide ambient aura -> rich mid glow -> soft edge rim
            const layers = [
                { width: 38, alpha: 0.22 + breathe * 0.10, blur: 28 },
                { width: 18, alpha: 0.34 + breathe * 0.12, blur: 14 },
                { width: 8, alpha: 0.48 + breathe * 0.12, blur: 6 }
            ];
            for (let li = 0; li < layers.length; li++) {
                const layer = layers[li];
                ctx.globalAlpha = layer.alpha;
                ctx.lineWidth = layer.width;
                if ('filter' in ctx) {
                    ctx.filter = layer.blur > 0 ? `blur(${layer.blur}px)` : 'none';
                }
                for (let ci = 0; ci < edgeModel.contours.length; ci++) {
                    traceSmoothCurveOnCtx(ctx, edgeModel.contours[ci], w, h);
                    ctx.stroke();
                }
            }
            // Punch out the interior of the smooth vector object silhouette so 100%
            // of the glow radiates outward from the edge into the background and
            // never bleeds inward on top of the object itself.
            if (edgeModel.cutoutLoops.length > 0) {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.globalAlpha = 1;
                if ('filter' in ctx)
                    ctx.filter = 'blur(1.5px)';
                ctx.fillStyle = '#000000';
                for (let ci = 0; ci < edgeModel.cutoutLoops.length; ci++) {
                    traceSmoothCurveOnCtx(ctx, edgeModel.cutoutLoops[ci], w, h);
                    ctx.fill();
                }
            }
            if (typeof ctx.restore === 'function')
                ctx.restore();
            return;
        }
        // Fallback (no image / CORS-tainted / jsdom unit test): smooth, slow ambient side-glows
        if (typeof ctx.createRadialGradient === 'function') {
            const alpha = 0.28 + breathe * 0.14;
            let colorL;
            let colorR;
            let fadeL;
            let fadeR;
            if (glowStyle === 'white') {
                colorL = `rgba(255, 255, 255, ${alpha})`;
                colorR = `rgba(226, 232, 240, ${alpha})`;
                fadeL = 'rgba(255, 255, 255, 0)';
                fadeR = 'rgba(226, 232, 240, 0)';
            }
            else if (glowStyle === 'blue') {
                colorL = `rgba(56, 189, 248, ${alpha})`;
                colorR = `rgba(37, 99, 235, ${alpha})`;
                fadeL = 'rgba(56, 189, 248, 0)';
                fadeR = 'rgba(37, 99, 235, 0)';
            }
            else if (glowStyle === 'warm') {
                colorL = `rgba(251, 191, 36, ${alpha})`;
                colorR = `rgba(249, 115, 22, ${alpha})`;
                fadeL = 'rgba(251, 191, 36, 0)';
                fadeR = 'rgba(249, 115, 22, 0)';
            }
            else {
                const hueL = Math.round(((angle * 180) / Math.PI) % 360);
                const hueR = (hueL + 150) % 360;
                colorL = `hsla(${hueL}, 90%, 62%, ${alpha})`;
                colorR = `hsla(${hueR}, 90%, 62%, ${alpha})`;
                fadeL = `hsla(${hueL}, 90%, 62%, 0)`;
                fadeR = `hsla(${hueR}, 90%, 62%, 0)`;
            }
            const sideR = Math.max(w * 0.34, h * 0.65, 60);
            const leftGlow = ctx.createRadialGradient(w * 0.22, h * 0.5, 0, w * 0.22, h * 0.5, sideR);
            leftGlow.addColorStop(0, colorL);
            leftGlow.addColorStop(1, fadeL);
            ctx.fillStyle = leftGlow;
            ctx.beginPath();
            ctx.arc(w * 0.22, h * 0.5, sideR, 0, Math.PI * 2);
            ctx.fill();
            const rightGlow = ctx.createRadialGradient(w * 0.78, h * 0.5, 0, w * 0.78, h * 0.5, sideR);
            rightGlow.addColorStop(0, colorR);
            rightGlow.addColorStop(1, fadeR);
            ctx.fillStyle = rightGlow;
            ctx.beginPath();
            ctx.arc(w * 0.78, h * 0.5, sideR, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    if (prefersReducedMotion) {
        drawFrame(0);
        return;
    }
    const animate = (t) => {
        if (ctxBox.animationFrameId === null && lastFrameT > 0) {
            stopped = true;
            return;
        }
        if (t - lastFrameT < 32) {
            ctxBox.animationFrameId = requestAnimationFrame(animate);
            return;
        }
        lastFrameT = t;
        drawFrame(t);
        ctxBox.animationFrameId = requestAnimationFrame(animate);
    };
    ctxBox.animationFrameId = requestAnimationFrame(animate);
}
const EFFECT_RENDERERS = {
    particles: renderParticles,
    waves: renderWaves,
    rain: (ctx, canvas, ctxBox) => renderRain(ctx, canvas, ctxBox, false),
    thunderstorm: (ctx, canvas, ctxBox) => renderRain(ctx, canvas, ctxBox, true),
    sunrise: (ctx, canvas, ctxBox) => renderSun(ctx, canvas, ctxBox, true),
    sunset: (ctx, canvas, ctxBox) => renderSun(ctx, canvas, ctxBox, false),
    fog: renderFog,
    autumn: renderAutumn,
    festival: renderFestival,
    santa: renderSanta,
    sea: renderSea,
    highlight: (ctx, canvas, ctxBox) => renderHighlight(ctx, canvas, ctxBox, 'rainbow'),
    'highlight-white': (ctx, canvas, ctxBox) => renderHighlight(ctx, canvas, ctxBox, 'white'),
    'highlight-blue': (ctx, canvas, ctxBox) => renderHighlight(ctx, canvas, ctxBox, 'blue'),
    'highlight-warm': (ctx, canvas, ctxBox) => renderHighlight(ctx, canvas, ctxBox, 'warm')
};
// Starts (or restarts) the given effect on `canvas`, tracking its RAF id and resize
// listener on `ctxBox` so a caller can stop it later with `stopBackgroundEffect`.
// Safe to call repeatedly — always stops any effect already running via this ctxBox first.
export function startBackgroundEffect(canvas, effect, ctxBox) {
    stopBackgroundEffect(ctxBox);
    if (!canvas || !effect || effect === 'none')
        return;
    const renderer = EFFECT_RENDERERS[effect];
    if (!renderer)
        return;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        return;
    const resize = () => {
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
    };
    resize();
    ctxBox.resizeHandler = resize;
    window.addEventListener('resize', ctxBox.resizeHandler);
    // The canvas's layout is often not settled on this synchronous call — in the
    // web-component target's shadow DOM, and whenever the host's height comes
    // from something that loads late, such as a background image. offsetWidth or
    // offsetHeight then reads 0 and every effect draws into a zero-size buffer.
    //
    // A single rAF retry used to cover this, and did not go far enough: a widget
    // sized by its background image is still 0 high on the next frame, so both
    // measurements read 0 and nothing re-measured again. On the published docs
    // that left the timer's canvas at 768x0 — the effect running perfectly, into
    // nothing.
    //
    // Observing the canvas instead reacts to layout whenever it actually
    // happens, however late, and covers container resizes for free. Renderers
    // read canvas.width/height fresh every frame, so re-measuring is enough on
    // its own — the renderer never needs restarting.
    requestAnimationFrame(resize);
    if (typeof ResizeObserver !== 'undefined') {
        ctxBox.resizeObserver = new ResizeObserver(resize);
        ctxBox.resizeObserver.observe(canvas);
    }
    renderer(ctx, canvas, ctxBox);
}
export function stopBackgroundEffect(ctxBox) {
    if (ctxBox.animationFrameId) {
        cancelAnimationFrame(ctxBox.animationFrameId);
        ctxBox.animationFrameId = null;
    }
    if (ctxBox.resizeHandler) {
        window.removeEventListener('resize', ctxBox.resizeHandler);
        ctxBox.resizeHandler = null;
    }
    if (ctxBox.resizeObserver) {
        ctxBox.resizeObserver.disconnect();
        ctxBox.resizeObserver = null;
    }
}
export const defaultBackgroundEffectPlugin = {
    start: startBackgroundEffect,
    stop: stopBackgroundEffect
};
