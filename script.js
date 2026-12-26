// O mesmo script serve as duas versões: / (português) e /en/ (inglês)
const EN = document.documentElement.lang === 'en';
const tr = (pt, en) => (EN ? en : pt);
const ROOT = EN ? '/' : './';

(() => {
  const hero = document.getElementById('inicio');
  const heroVideo = document.getElementById('hero-video');
  if (!hero || !heroVideo) return;

  // O vídeo web já termina exatamente no aperto completo (sem partículas)
  const REVEAL_AT = 2.05;

  heroVideo.muted = true;
  heroVideo.loop = false;

  let revealed = false;
  let frozen = false;
  let rafId = null;

  const revealText = () => {
    if (revealed) return;
    revealed = true;
    hero.classList.add('is-revealed');
  };

  const freezeFrame = () => {
    revealText();
    if (frozen) return;
    frozen = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    heroVideo.pause();
  };

  const watchFrame = () => {
    if (frozen || revealed) return;
    if (heroVideo.currentTime >= REVEAL_AT) {
      revealText();
      return;
    }
    if (typeof heroVideo.requestVideoFrameCallback === 'function') {
      heroVideo.requestVideoFrameCallback(watchFrame);
    } else {
      rafId = requestAnimationFrame(watchFrame);
    }
  };

  const startPlayback = () => {
    frozen = false;
    const playPromise = heroVideo.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          watchFrame();
        })
        .catch(() => {
          // Se autoplay for bloqueado pelo navegador, mostra o texto e toca ao interagir
          revealText();
          const resumeOnInteraction = () => {
            heroVideo
              .play()
              .then(() => watchFrame())
              .catch(() => {});
            window.removeEventListener('pointerdown', resumeOnInteraction);
            window.removeEventListener('keydown', resumeOnInteraction);
          };
          window.addEventListener('pointerdown', resumeOnInteraction, { once: true });
          window.addEventListener('keydown', resumeOnInteraction, { once: true });
        });
    } else {
      watchFrame();
    }
  };

  if (heroVideo.readyState >= 3) {
    startPlayback();
  } else {
    heroVideo.addEventListener('canplay', startPlayback, { once: true });
  }

  heroVideo.addEventListener('ended', freezeFrame);

  // O texto nunca fica refém do vídeo: se ele não começou logo, ou travou no meio, o nome aparece
  setTimeout(() => {
    if (heroVideo.paused || heroVideo.currentTime === 0) revealText();
  }, Math.max(0, 900 - performance.now())); // contado desde a abertura da página
  setTimeout(revealText, 2700);

  // Menu: aparece depois da abertura e marca a seção que está na tela
  const siteNav = document.getElementById('site-nav');
  if (siteNav && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      siteNav.classList.toggle('is-visible', !entry.isIntersecting);
    }, { rootMargin: '-120px 0px 0px' }).observe(hero);

    const links = new Map([...siteNav.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const link = links.get(entry.target.id);
        if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }, { rootMargin: '-45% 0px -54.9%' });
    links.forEach((_, id) => spy.observe(document.getElementById(id)));

    // No computador a linha do tempo acende com a rolagem: o menu leva até o ponto em que ela já está acesa
    links.get('experiencias').addEventListener('click', (event) => {
      const track = document.getElementById('timeline-track');
      const extra = track.offsetHeight - window.innerHeight;
      if (window.innerWidth <= 900 || extra < 200) return;
      event.preventDefault();
      window.scrollTo({ top: track.getBoundingClientRect().top + window.scrollY + extra * 0.75 });
    });
  }

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      revealed = false;
      frozen = false;
      hero.classList.remove('is-revealed');
      heroVideo.currentTime = 0;
      startPlayback();
    }
  });

  // Footer vídeo wireframe — toca apenas quando visível
  const footerVideo = document.getElementById('footer-video');
  if (footerVideo) {
    footerVideo.muted = true;
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              footerVideo.play().catch(() => {});
            } else {
              footerVideo.pause();
            }
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(footerVideo);
      // Começa a baixar um pouco antes de chegar na tela, para não aparecer preto
      const preloader = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        preloader.disconnect();
        footerVideo.preload = 'auto';
      }, { rootMargin: '900px 0px' });
      preloader.observe(footerVideo);
    } else {
      footerVideo.play().catch(() => {});
    }
  }

  // Formulário de contato — envia pelo Formspree (endereço no "action" do form, em index.html)
  const form = document.getElementById('contact-form');
  const status = document.getElementById('contact-status');
  if (form && status) {
    const submitButton = form.querySelector('.contact-submit');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const nome = form.elements.nome.value.trim();
      const email = form.elements.email.value.trim();
      const mensagem = form.elements.mensagem.value.trim();

      if (!nome || !email || !mensagem) {
        status.textContent = tr('Preencha nome, e-mail e mensagem para enviar.', 'Please fill in your name, email and message.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent = tr('Informe um endereço de e-mail válido.', 'Please enter a valid email address.');
        return;
      }

      if (form.action.includes('SEU_CODIGO')) {
        status.textContent = tr('O envio ainda não está ativo. Tente novamente mais tarde.', 'The form is not active yet. Please try again later.');
        return;
      }

      submitButton.disabled = true;
      status.textContent = tr('Enviando...', 'Sending...');
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`Formspree respondeu ${response.status}`);
        form.reset();
        status.textContent = tr('Mensagem enviada! Obrigado pelo contato, respondo em breve.', 'Message sent! Thanks for reaching out, I will reply soon.');
      } catch (error) {
        console.error(error);
        // O texto digitado é mantido para a pessoa poder tentar de novo
        status.textContent = tr('Não foi possível enviar agora. Tente novamente em instantes.', 'Could not send right now. Please try again in a moment.');
      } finally {
        submitButton.disabled = false;
      }
    });
  }

  // ===== Projetos: parede curva de ponta a ponta da tela =====
  // As cenas são telas reais, menos as do Bot Lembrar e do Projeto Integrador IV, que são ilustrações.
  const bar = (x, y, w, o = 0.3, h = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#fff" fill-opacity="${o}" />`;
  const panel = (x, y, w, h, r = 14) => `<rect class="sc-panel" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" />`;
  const label = (x, y, text, cls = '', extra = '') => `<text class="${cls}" x="${x}" y="${y}" ${extra}>${text}</text>`;
  const scene = (body) => `<svg class="scene" viewBox="0 0 640 372" aria-hidden="true">${body}</svg>`;

  const projects = [
    {
      name: 'Gabaritei',
      kind: tr('Plataforma educacional inteligente', 'Smart learning platform'),
      github: 'https://github.com/italodsz/Gabaritei---PI-VI',
      tech: ['Python', 'FastAPI', 'SQLite', 'Machine Learning', tr('TRI', 'IRT')],
      desc: tr('Plataforma de estudos para o ENEM, feita em equipe, com 2.657 questões reais e recomendação personalizada para cada estudante.', 'Study platform for ENEM, Brazil\'s national college entrance exam. Built by a team, with 2,657 real questions and personalized recommendations for each student.'),
      role: tr('Comecei o dataset, com a limpeza e a seleção dos dados. Depois fiquei responsável pelo recomendador de dificuldade, que usa a TRI para indicar questões no nível do aluno.', 'I started the dataset, cleaning and selecting the data. Then I took charge of the difficulty recommender, which uses Item Response Theory (IRT) to suggest questions at the student\'s level.'),
      // Telas reais: início do app e, por cima, a conta do recomendador de dificuldade
      visual: scene(`
        <defs><clipPath id="gb-a"><rect x="322" y="190" width="302" height="167" rx="12" /></clipPath></defs>
        <rect width="640" height="372" fill="#f9f9f9" />
        <image href="${ROOT}imagem/projetos/gabaritei-inicio.webp" width="745" height="372" />
        <rect x="316" y="184" width="314" height="179" rx="16" fill="#0b0a0a" fill-opacity="0.22" />
        <image href="${ROOT}imagem/projetos/gabaritei-recomendador.webp" x="322" y="190" width="302" height="167" clip-path="url(#gb-a)" />
        <rect x="322" y="190" width="302" height="167" rx="12" fill="none" stroke="#ef7b52" stroke-width="2" />
      `),
    },
    {
      name: 'Bot Lembrar',
      kind: tr('Assistente pessoal com IA', 'AI personal assistant'),
      github: 'https://github.com/Silveira-k7/bot-lembrar',
      tech: ['Python', 'FastAPI', 'SQLite', 'SQLAlchemy', 'OpenAI API', 'Twilio', 'APScheduler'],
      desc: tr('Assistente pessoal integrado ao WhatsApp para gerenciamento de tarefas, interpretação de mensagens em linguagem natural e envio automático de lembretes personalizados.', 'WhatsApp assistant that manages tasks, understands messages written in natural language and sends personalized reminders automatically.'),
      visual: scene(`
        ${panel(24, 22, 392, 328)}
        <circle cx="56" cy="54" r="15" fill="#ef7b52" /><path d="M49 54 l5 5 l9 -10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        ${label(82, 60, 'Bot Lembrar', 'sc-strong')}
        <path d="M24 86 H416" stroke="#fff" stroke-opacity="0.12" />
        <rect x="112" y="106" width="284" height="50" rx="16" fill="#ef7b52" />
        ${label(130, 137, tr('Me lembra da prova amanhã às 19h', 'Remind me: exam tomorrow at 7 pm'), 'sc-dark')}
        <g class="sc-late"><rect x="44" y="172" width="262" height="50" rx="16" fill="#fff" fill-opacity="0.12" />
        ${label(62, 203, tr('Lembrete salvo: amanhã, 19h', 'Saved: tomorrow, 7 pm'))}</g>
        <g class="sc-later"><rect x="44" y="250" width="352" height="76" rx="16" fill="#fff" fill-opacity="0.06" stroke="#ef7b52" stroke-width="1.5" />
        <path d="M74 296 h28 c-4 -5 -4 -9 -4 -14 a10 10 0 0 0 -20 0 c0 5 0 9 -4 14 z M84 302 a5 5 0 0 0 8 0" stroke="#ef7b52" stroke-width="2.5" fill="none" stroke-linejoin="round" />
        ${label(122, 283, tr('Lembrete automático', 'Automatic reminder'), 'sc-strong')}${label(122, 307, tr('Prova hoje às 19h', 'Exam today at 7 pm'), 'sc-small')}</g>
        ${['WhatsApp', 'FastAPI', tr('IA', 'AI'), 'SQLite'].map((t, i) => `${panel(446, 22 + i * 87, 170, 67)}${label(531, 61 + i * 87, t, 'sc-strong', 'text-anchor="middle"')}${i ? `<path class="sc-draw" pathLength="1" d="M531 ${2 + i * 87} V${22 + i * 87}" />` : ''}`).join('')}
      `),
    },
    {
      name: 'Pergamum',
      kind: tr('Extensão de navegador', 'Browser extension'),
      github: 'https://github.com/Silveira-k7/pergamum-estensao',
      tech: ['JavaScript', 'HTML', 'CSS', 'FastAPI', 'SQLite'],
      desc: tr('Extensão para Chrome e Edge que captura os dados de empréstimo de notebooks na tela do Pergamum e salva em uma API própria, sem digitar tudo de novo. O painel já reúne 420 registros.', 'Chrome and Edge extension that captures laptop loan data from the Pergamum library system and saves it to a custom API, so nobody has to type it again. The dashboard already holds 420 records.'),
      // Telas reais: painel (dados dos alunos cobertos) e a janela da extensão por cima
      visual: scene(`
        <defs><clipPath id="pg-a"><rect x="348" y="152" width="268" height="212" rx="12" /></clipPath></defs>
        <rect width="640" height="372" fill="#f3f6fa" />
        <image href="${ROOT}imagem/projetos/pergamum-painel.webp" width="925" height="372" />
        <rect x="342" y="146" width="280" height="224" rx="16" fill="#0b0a0a" fill-opacity="0.22" />
        <image href="${ROOT}imagem/projetos/pergamum-extensao.webp" x="348" y="152" width="268" height="212" clip-path="url(#pg-a)" />
        <rect x="348" y="152" width="268" height="212" rx="12" fill="none" stroke="#ef7b52" stroke-width="2" />
      `),
    },
    {
      name: tr('Dashboard de Colisão', 'Traffic Crash Dashboard'),
      kind: tr('Análise de dados', 'Data analysis'),
      github: 'https://github.com/Silveira-k7/Dashboard-de-Colisao',
      tech: ['Python', 'Dash', tr('Visualização de dados', 'Data visualization')],
      desc: tr('Dashboards interativos com dados abertos da PRF sobre colisões de trânsito, para analisar gravidade, localização e comparação entre grupos.', 'Interactive dashboards built on open data from Brazil\'s Federal Highway Police, to explore crash severity, location and differences between groups.'),
      // Tela real do dashboard
      visual: scene(`
        <rect width="640" height="372" fill="#f7f9fc" />
        <image href="${ROOT}imagem/projetos/dashboard-colisao.webp" y="8" width="640" height="348" />
      `),
    },
    {
      name: tr('Projeto Integrador IV', 'Consulting Platform'),
      kind: tr('Plataforma de consultoria', 'Web platform'),
      github: 'https://github.com/OctavioNascimento23/SI-PI4-2025-T1-G05',
      tech: ['Java', 'Spring Boot', 'React', 'PostgreSQL', 'WebSocket'],
      desc: tr('Plataforma web feita em equipe na faculdade que conecta clientes e consultores, com projetos, chat em tempo real e roadmaps gerados em PDF.', 'Web platform built by a university team that connects clients and consultants, with projects, real-time chat and roadmaps exported to PDF.'),
      role: tr('Fiquei com o back-end: montei a primeira versão, com as tabelas do banco, as rotas da API e o Docker.', 'I worked on the back end: I built the first version, with the database tables, API routes and Docker setup.'),
      visual: scene(`
        ${panel(24, 22, 350, 328)}
        ${label(46, 56, tr('Chat do projeto', 'Project chat'), 'sc-strong')}
        <path d="M24 76 H374" stroke="#fff" stroke-opacity="0.12" />
        ${label(46, 104, tr('Cliente', 'Client'), 'sc-small')}<rect x="44" y="114" width="226" height="44" rx="14" fill="#fff" fill-opacity="0.11" />${bar(62, 132, 176, 0.6)}
        ${label(352, 186, tr('Consultor', 'Consultant'), 'sc-small', 'text-anchor="end"')}<rect x="124" y="196" width="230" height="44" rx="14" fill="#ef7b52" />${bar(142, 214, 180, 0.95)}
        <g class="sc-late"><rect x="124" y="254" width="230" height="70" rx="14" fill="#fff" fill-opacity="0.06" stroke="#ef7b52" stroke-width="1.5" />
        <path d="M144 270 h18 l9 9 v29 h-27 z M162 270 v9 h9" fill="none" stroke="#ef7b52" stroke-width="2.2" stroke-linejoin="round" />
        ${label(188, 295, 'Roadmap.pdf', 'sc-strong')}</g>
        ${panel(392, 22, 224, 328)}
        ${label(414, 56, 'Roadmap', 'sc-strong')}
        <path d="M424 96 V306" stroke="#fff" stroke-opacity="0.18" stroke-width="3" />
        <path class="sc-draw" pathLength="1" d="M424 96 V236" />
        ${[0, 1, 2, 3].map((i) => `<circle cx="424" cy="${96 + i * 70}" r="10" fill="${i < 3 ? '#ef7b52' : '#2a2a2a'}" stroke="#0b0b0b" stroke-width="4" />${bar(450, 86 + i * 70, 130, i < 3 ? 0.7 : 0.25)}${bar(450, 102 + i * 70, 84, 0.2, 6)}`).join('')}
      `),
    },
    {
      name: 'Zik',
      kind: tr('Jogo de raciocínio lógico', 'Logic puzzle game'),
      demo: 'https://zik.joao-silveira163.workers.dev/',
      demoLabel: tr('Jogar agora ↗', 'Play now ↗'),
      tech: ['Cocos', tr('Lógica', 'Logic'), tr('Algoritmos', 'Algorithms'), tr('Geração procedural', 'Procedural generation')],
      desc: tr('Ligue os números em ordem com uma única trilha, sem cruzar, até preencher todas as casas. Tem níveis de dificuldade, cronômetro, dicas e ranking.', 'Connect the numbers in order with a single path, without crossing it, until every cell is filled. It has difficulty levels, a timer, hints and a leaderboard.'),
      // Telas reais do jogo
      visual: scene(`
        <defs><clipPath id="zik-a"><rect x="66" y="28" width="236" height="425" rx="22" /></clipPath><clipPath id="zik-b"><rect x="338" y="28" width="236" height="425" rx="22" /></clipPath></defs>
        <image href="${ROOT}imagem/projetos/zik-inicio.webp" x="66" y="28" width="236" height="425" clip-path="url(#zik-a)" />
        <image href="${ROOT}imagem/projetos/zik-fase.webp" x="338" y="28" width="236" height="425" clip-path="url(#zik-b)" />
      `),
    },
  ];

  const stage = document.getElementById('projects-stage');
  const wall = document.getElementById('projects-wall');
  const floor = document.getElementById('projects-floor');
  const tabsWrap = document.getElementById('projects-tabs');
  const info = document.getElementById('project-info');

  if (stage && wall && info) {
    const total = projects.length;
    const stepAngle = (31 * Math.PI) / 180;
    const wrap = (value) => ((value % total) + total) % total;
    const pad = (n) => String(n).padStart(2, '0');

    const cards = projects.map((project, i) => {
      const card = document.createElement('div');
      card.className = 'project-card';
      card.dataset.index = String(i);
      card.innerHTML = `
        <div class="project-card__bar"><span class="card-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${project.name}</span></div>
        ${project.visual}`;
      wall.appendChild(card);
      return card;
    });

    const tabs = projects.map((project, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'project-tab';
      tab.textContent = project.name;
      tab.addEventListener('click', () => goTo(i));
      tabsWrap.appendChild(tab);
      return tab;
    });

    const counterEl = document.getElementById('project-counter');
    const titleEl = document.getElementById('project-title');
    const kindEl = document.getElementById('project-kind');
    const descEl = document.getElementById('project-desc');
    const roleEl = document.getElementById('project-role');
    const roleTextEl = document.getElementById('project-role-text');
    const techEl = document.getElementById('project-tech');
    const repoEl = document.getElementById('project-repo');

    let position = 0; // posição contínua na parede, em número de projetos
    let target = 0;
    let active = -1;
    let cardWidth = 0;
    let frame = null;
    let lastTime = 0;
    let drag = null;

    const setActive = (index) => {
      if (index === active) return;
      active = index;
      const project = projects[index];
      cards.forEach((card, i) => card.classList.toggle('is-active', i === index));
      tabs.forEach((tab, i) => {
        tab.classList.toggle('is-active', i === index);
        if (i === index) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      });
      counterEl.textContent = `${pad(index + 1)} / ${pad(total)}`;
      titleEl.textContent = project.name;
      kindEl.textContent = project.kind;
      descEl.textContent = project.desc;
      roleEl.hidden = !project.role;
      roleTextEl.textContent = project.role || '';
      techEl.replaceChildren(...project.tech.map((name) => {
        const item = document.createElement('li');
        item.textContent = name;
        return item;
      }));
      const url = project.demo || project.github;
      repoEl.textContent = project.demo ? project.demoLabel : project.github ? tr('Ver no GitHub ↗', 'View on GitHub ↗') : tr('GitHub em breve', 'GitHub coming soon');
      if (url) {
        repoEl.href = url;
        repoEl.removeAttribute('aria-disabled');
      } else {
        repoEl.removeAttribute('href');
        repoEl.setAttribute('aria-disabled', 'true');
      }
      info.classList.remove('is-changing');
      void info.offsetWidth;
      info.classList.add('is-changing');
    };

    const layout = () => {
      const radius = cardWidth * 1.9;
      cards.forEach((card, i) => {
        let offset = wrap(i - position);
        if (offset > total / 2) offset -= total;
        const distance = Math.abs(offset);
        const visible = distance < 2.4;
        card.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) return;
        const angle = offset * stepAngle;
        const x = Math.sin(angle) * radius;
        const z = (1 - Math.cos(angle)) * radius;
        card.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${(-angle).toFixed(4)}rad)`;
        card.style.opacity = Math.max(0, 1 - distance * 0.42).toFixed(3);
      });
      if (floor) floor.style.transform = `translate3d(${(-(((position % 1) + 1) % 1) * 480).toFixed(1)}px, 0, 0)`;
      setActive(wrap(Math.round(position)));
    };

    const tick = (now) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      position += (target - position) * (1 - Math.exp(-dt / (drag ? 45 : 140)));
      const settled = !drag && Math.abs(target - position) < 0.0008;
      if (settled) position = target;
      layout();
      frame = settled ? null : requestAnimationFrame(tick);
    };

    const wake = () => {
      if (frame !== null) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const moveBy = (step) => {
      target = Math.round(target) + step;
      wake();
    };

    // Vai pelo caminho mais curto até o projeto escolhido
    function goTo(index) {
      const base = Math.round(target);
      let step = wrap(index - base);
      if (step > total / 2) step -= total;
      moveBy(step);
    }

    document.getElementById('project-prev').addEventListener('click', () => moveBy(-1));
    document.getElementById('project-next').addEventListener('click', () => moveBy(1));

    stage.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveBy(-1);
      else if (event.key === 'ArrowRight') moveBy(1);
      else return;
      event.preventDefault();
    });

    stage.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, from: target, lastX: event.clientX, lastTime: event.timeStamp, speed: 0, moved: false };
      stage.setPointerCapture(event.pointerId);
    });

    stage.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (!drag.moved) return;
      const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
      drag.speed = drag.speed * 0.6 + ((event.clientX - drag.lastX) / elapsed) * 0.4;
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
      target = drag.from - dx / (cardWidth * 0.95);
      wake();
    });

    stage.addEventListener('pointerup', (event) => {
      if (!drag) return;
      const { moved, speed } = drag;
      drag = null;
      if (moved) {
        // Um puxão rápido continua até o próximo projeto
        target = Math.round(target - (speed * 180) / cardWidth);
        wake();
        return;
      }
      const card = document.elementFromPoint(event.clientX, event.clientY)?.closest('.project-card');
      if (card) goTo(Number(card.dataset.index));
    });

    stage.addEventListener('pointercancel', () => {
      if (!drag) return;
      drag = null;
      target = Math.round(target);
      wake();
    });

    const measure = () => {
      cardWidth = cards[0].offsetWidth;
      layout();
    };
    window.addEventListener('resize', measure, { passive: true });
    measure();
  }
})();

// Linha do tempo da experiência: avança da esquerda para a direita (em pé no celular)
(() => {
  const track = document.getElementById('timeline-track');
  const timeline = document.getElementById('timeline');
  if (!track || !timeline) return;

  const pin = track.querySelector('.tl-pin');
  const items = [...timeline.querySelectorAll('.tl-item')];
  const vertical = window.matchMedia('(max-width: 900px)');
  const clamp = (n) => Math.min(Math.max(n, 0), 1);
  const ease = (n) => n * n * (3 - 2 * n);

  let start = 0; // rolagem em que a luz sai do começo
  let distance = 1; // quanto rolar até ela chegar ao fim
  let length = 1;
  let spread = 1; // distância que a luz percorre enquanto um item acende
  let nodes = [];
  let current = null;
  let frame = null;
  let lastTime = 0;

  // Mede tudo de uma vez; durante a rolagem nada precisa ser medido de novo
  const measure = () => {
    const vh = window.innerHeight;
    const pinHeight = pin.offsetHeight;
    const pinned = !vertical.matches && pinHeight <= vh;
    const hold = pinned ? vh * 1.1 : 0;

    track.classList.toggle('is-pinned', pinned);
    track.style.height = pinned ? `${pinHeight + hold}px` : '';
    const pinTop = (vh - pinHeight) / 2;
    track.style.setProperty('--pin-top', `${pinTop}px`);

    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    if (pinned) {
      // Começa pouco antes de a seção parar e termina pouco antes de ela soltar
      start = trackTop - pinTop - vh * 0.2;
      distance = vh * 0.2 + hold * 0.88;
    } else {
      const top = timeline.getBoundingClientRect().top + window.scrollY;
      start = top - vh * (vertical.matches ? 0.62 : 0.8);
      distance = vertical.matches ? timeline.offsetHeight : timeline.offsetHeight * 0.5 + vh * 0.3;
    }

    // Na horizontal a linha vai de uma borda à outra da tela, além da largura do conteúdo
    const full = document.documentElement.clientWidth;
    const bleed = (full - timeline.offsetWidth) / 2;
    timeline.style.setProperty('--full', `${full}px`);
    length = vertical.matches ? timeline.offsetHeight : full;
    spread = vertical.matches ? 150 : timeline.offsetWidth * 0.2;
    timeline.style.setProperty('--len', `${length}px`);
    nodes = items.map((item) => {
      const node = item.querySelector('.tl-node');
      return vertical.matches ? item.offsetTop + node.offsetTop : bleed + item.offsetLeft + node.offsetLeft;
    });
  };

  // Só escreve o que mudou, e só em quem usa: o resto da linha não é recalculado a cada quadro
  const lights = timeline.querySelectorAll('.timeline__fill, .timeline__head');
  const written = new Map();
  const write = (el, name, value) => {
    if (written.get(el) === value) return;
    written.set(el, value);
    el.style.setProperty(name, value);
  };

  const render = () => {
    const light = current * length;
    lights.forEach((el) => write(el, '--p', current.toFixed(4)));
    items.forEach((item, i) => {
      write(item, '--on', ease(clamp((light - nodes[i]) / spread)).toFixed(3));
    });
  };

  // A luz persegue a rolagem aos poucos, o que tira os degraus da roda do mouse
  const tick = (now) => {
    const target = clamp((window.scrollY - start) / distance);
    const dt = Math.min(now - lastTime, 200);
    lastTime = now;
    current += (target - current) * (1 - Math.exp(-dt / 130));
    const done = Math.abs(target - current) < 0.0004;
    if (done) current = target;
    render();
    frame = done ? null : requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame !== null) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const refresh = () => {
    measure();
    if (current === null) current = clamp((window.scrollY - start) / distance);
    render();
    wake();
  };

  refresh();
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(document.body);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      timeline.classList.toggle('is-offscreen', !entry.isIntersecting);
    }).observe(timeline);
  }
})();

// Os sinais de energia param quando a seção sai da tela
(() => {
  const section = document.querySelector('.section--about');
  if (!section || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([entry]) => {
    section.classList.toggle('is-offscreen', !entry.isIntersecting);
  }).observe(section);
})();

// Números do resumo: contam de 0 até o valor quando a barra aparece na tela
(() => {
  const stats = document.querySelector('.stats');
  if (!stats || !('IntersectionObserver' in window)) return;

  const numbers = [...stats.querySelectorAll('.stats__value')]
    .map((el) => ({ el, end: Number(el.textContent) }))
    .filter(({ end }) => end > 0);
  const show = (progress) => numbers.forEach(({ el, end }) => {
    const text = String(Math.round(end * progress));
    if (el.textContent !== text) el.textContent = text;
  });

  show(0);
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    let begin = null;
    const step = (now) => {
      begin ??= now;
      const t = Math.min((now - begin) / 1400, 1);
      show(1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.5 });
  observer.observe(stats);
})();

// Formação: no computador um painel aberto por vez; no celular cada um abre e fecha sozinho
(() => {
  const stage = document.getElementById('edu-stage');
  if (!stage) return;

  const panels = [...stage.querySelectorAll('.edu-panel')];
  const buttons = panels.map((panel) => panel.querySelector('.edu-panel__btn'));
  const stacked = window.matchMedia('(max-width: 900px)');
  let hoverTimer = null;

  const setOpen = (index, open) => {
    panels[index].classList.toggle('is-open', open);
    buttons[index].setAttribute('aria-expanded', String(open));
  };

  const openOnly = (index) => panels.forEach((_, i) => setOpen(i, i === index));

  panels.forEach((panel, index) => {
    buttons[index].addEventListener('click', () => {
      clearTimeout(hoverTimer);
      if (stacked.matches) setOpen(index, !panel.classList.contains('is-open'));
      else openOnly(index);
    });

    panel.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || stacked.matches) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => openOnly(index), 110);
    });
    panel.addEventListener('pointerleave', () => clearTimeout(hoverTimer));

    buttons[index].addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (index + step + panels.length) % panels.length;
      buttons[next].focus();
      if (!stacked.matches) openOnly(next);
    });
  });

  stacked.addEventListener('change', () => {
    if (!stacked.matches) openOnly(Math.max(0, panels.findIndex((p) => p.classList.contains('is-open'))));
  });
})();
