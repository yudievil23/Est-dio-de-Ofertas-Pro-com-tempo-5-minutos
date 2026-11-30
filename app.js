/*
 * EDITOR DE OFERTAS — ESTÚDIO PRO (VERSÃO COMPLETA)
 * Motor gráfico em Canvas 1200x860 (Exportação 2400x1720px)
 * Inclui:
 * - Controle de Tempo Individual por IP (5 minutos + Bloqueio + Senha 332133)
 * - Detecção Automática de Dispositivo e Adaptação de Tela
 * - Logo Clicável e Arrastável, Edição de Comércio e Oferta, PNG Arrastável e Manual Interativo.
 */
(() => {
  'use strict';

  const STORE = {
    ofertas: 'comercial_silva_ofertas_v2',
    rascunho: 'comercial_silva_rascunho_v2',
    logo: 'comercial_silva_logo_v2',
    logoLayout: 'comercial_silva_logo_layout_v2',
    ipSessions: 'gerador_ofertas_ip_sessions_v1',
    deviceFallbackId: 'gerador_ofertas_device_uid_v1'
  };

  // Configurações do Temporizador de 5 Minutos por IP
  const TRIAL_DURATION_MS = 5 * 60 * 1000; // 5 minutos exatos
  const UNLOCK_PASSWORD = '332133';

  const W = 1200;
  const H = 860;
  const EXPORT_SCALE = 2;
  const BASE_LOGO_SIZE = 196;

  const FONTS = {
    impact: '"Arial Black", Impact, "Anton", sans-serif',
    inter: '"Inter", "Arial Black", sans-serif',
    montserrat: '"Montserrat", "Arial Black", sans-serif',
    oswald: '"Oswald", "Arial Black", sans-serif'
  };

  const $ = (id) => document.getElementById(id);

  // ==================================================
  // 1. DETECÇÃO AUTOMÁTICA DE DISPOSITIVO E TELA
  // ==================================================
  function detectAndAdaptDevice() {
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || '';
    const width = window.innerWidth;
    const height = window.innerHeight;
    const isTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;

    let deviceType = 'Desktop';
    let deviceCode = 'desktop';

    const isIPad = /iPad/i.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isIPhone = /iPhone|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isAndroidTablet = isAndroid && !/Mobile/i.test(ua);
    const isAndroidPhone = isAndroid && /Mobile/i.test(ua);

    if (isIPhone) {
      deviceType = 'iPhone';
      deviceCode = 'iphone';
    } else if (isAndroidPhone) {
      deviceType = 'Celular Android';
      deviceCode = 'android-phone';
    } else if (isIPad) {
      deviceType = 'iPad';
      deviceCode = 'ipad';
    } else if (isAndroidTablet || (isTouch && width >= 600 && width <= 1180)) {
      deviceType = 'Tablet';
      deviceCode = 'tablet';
    } else if (width <= 640) {
      deviceType = 'Smartphone';
      deviceCode = 'mobile';
    } else if (width <= 1366) {
      deviceType = 'Notebook';
      deviceCode = 'notebook';
    } else {
      deviceType = 'Desktop';
      deviceCode = 'desktop';
    }

    const orientation = width >= height ? 'landscape' : 'portrait';
    document.documentElement.setAttribute('data-device', deviceCode);
    document.documentElement.setAttribute('data-orientation', orientation);

    const badge = $('device-indicator-badge');
    if (badge) {
      badge.textContent = `${deviceType} · ${width}×${height}`;
    }
  }

  window.addEventListener('resize', detectAndAdaptDevice);
  window.addEventListener('orientationchange', detectAndAdaptDevice);

  // ==================================================
  // 2. CONTROLE DE TEMPO INDIVIDUAL POR IP (5 MINUTOS)
  // ==================================================
  let currentClientIP = null;
  let trialInterval = null;
  let isPageLocked = false;

  function getDeviceFallbackID() {
    try {
      let uid = localStorage.getItem(STORE.deviceFallbackId);
      if (!uid) {
        uid = 'LOCAL-' + Math.random().toString(36).substring(2, 10).toUpperCase();
        localStorage.setItem(STORE.deviceFallbackId, uid);
      }
      return uid;
    } catch {
      return 'LOCAL-GUEST';
    }
  }

  async function resolveClientIP() {
    const endpoints = [
      'https://api.ipify.org?format=json',
      'https://api64.ipify.org?format=json',
      'https://ipapi.co/json/'
    ];

    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        clearTimeout(timeout);
        if (response.ok) {
          const data = await response.json();
          if (data && data.ip) {
            return String(data.ip).trim();
          }
        }
      } catch {
        // Tenta o próximo provedor caso haja bloqueio de rede ou modo offline
      }
    }
    return getDeviceFallbackID();
  }

  function loadIPSessionsMap() {
    try {
      const raw = localStorage.getItem(STORE.ipSessions);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveIPSessionsMap(map) {
    try {
      localStorage.setItem(STORE.ipSessions, JSON.stringify(map));
    } catch {
      // Ignora erro de quota
    }
  }

  function getOrCreateIPSession(ip) {
    const sessions = loadIPSessionsMap();
    const now = Date.now();

    if (!sessions[ip] || typeof sessions[ip].expiresAt !== 'number') {
      sessions[ip] = {
        ip,
        startedAt: now,
        expiresAt: now + TRIAL_DURATION_MS,
        unlockCount: 0
      };
      saveIPSessionsMap(sessions);
    }
    return sessions[ip];
  }

  function extendIPSessionBy5Minutes(ip) {
    const sessions = loadIPSessionsMap();
    const now = Date.now();
    const prev = sessions[ip] || { ip, unlockCount: 0 };

    sessions[ip] = {
      ip,
      startedAt: now,
      expiresAt: now + TRIAL_DURATION_MS,
      unlockCount: (prev.unlockCount || 0) + 1
    };
    saveIPSessionsMap(sessions);
    return sessions[ip];
  }

  function formatRemainingTime(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function lockPageForIP(ip) {
    isPageLocked = true;
    document.body.classList.add('app-locked');
    const overlay = $('trial-lock-overlay');
    const ipLabel = $('lock-ip-label');
    const passInput = $('trial-password-input');
    const errorMsg = $('trial-password-error');

    if (ipLabel) ipLabel.textContent = ip;
    if (errorMsg) errorMsg.hidden = true;
    if (passInput) passInput.value = '';
    if (overlay) {
      overlay.hidden = false;
      setTimeout(() => passInput && passInput.focus(), 80);
    }
  }

  function unlockPageForIP() {
    isPageLocked = false;
    document.body.classList.remove('app-locked');
    const overlay = $('trial-lock-overlay');
    if (overlay) overlay.hidden = true;
  }

  function updateTrialTimerTick() {
    if (!currentClientIP) return;
    const session = getOrCreateIPSession(currentClientIP);
    const remainingMs = session.expiresAt - Date.now();

    const timerDisplay = $('trial-timer-display');
    const timerPill = $('trial-timer-pill');

    if (timerDisplay) {
      timerDisplay.textContent = formatRemainingTime(remainingMs);
    }

    if (timerPill) {
      timerPill.classList.toggle('warning', remainingMs <= 60000 && remainingMs > 0);
    }

    if (remainingMs <= 0) {
      if (!isPageLocked) {
        lockPageForIP(currentClientIP);
      }
    } else if (isPageLocked) {
      unlockPageForIP();
    }
  }

  async function initIPTrialController() {
    currentClientIP = await resolveClientIP();
    getOrCreateIPSession(currentClientIP);
    updateTrialTimerTick();

    if (trialInterval) clearInterval(trialInterval);
    trialInterval = setInterval(updateTrialTimerTick, 1000);

    // Sincroniza caso o usuário abra outra aba no mesmo navegador/IP
    window.addEventListener('storage', (event) => {
      if (event.key === STORE.ipSessions) {
        updateTrialTimerTick();
      }
    });
  }

  // Validação da senha 332133 na tela de bloqueio
  const unlockForm = $('trial-unlock-form');
  if (unlockForm) {
    unlockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('trial-password-input');
      const errorMsg = $('trial-password-error');
      const typed = (input?.value || '').trim();

      if (typed === UNLOCK_PASSWORD) {
        if (errorMsg) errorMsg.hidden = true;
        extendIPSessionBy5Minutes(currentClientIP || getDeviceFallbackID());
        unlockPageForIP();
        updateTrialTimerTick();
        showToast('Senha aceita! Acesso liberado por mais 5 minutos.');
      } else {
        if (errorMsg) errorMsg.hidden = false;
        if (input) {
          input.value = '';
          input.focus();
        }
      }
    });
  }

  // ==================================================
  // 3. DADOS, PALETAS, MODELOS E MANUAL DO EDITOR
  // ==================================================
  const COLOR_SWATCHES = [
    { id: 'vermelho', name: 'Vermelho Supermercado', bg: '#dc2626', accent: '#facc15', pricebox: '#1e293b', text: '#ffffff' },
    { id: 'azul', name: 'Azul Comercial', bg: '#1045b2', accent: '#ff7f05', pricebox: '#ffdf00', text: '#ffffff' },
    { id: 'verde', name: 'Verde Hortifrúti', bg: '#16a34a', accent: '#bef264', pricebox: '#052e16', text: '#ffffff' },
    { id: 'laranja', name: 'Laranja Oferta', bg: '#d97706', accent: '#fef08a', pricebox: '#451a03', text: '#ffffff' },
    { id: 'roxo', name: 'Roxo Relâmpago', bg: '#7c3aed', accent: '#ddd6fe', pricebox: '#2e1065', text: '#ffffff' },
    { id: 'black', name: 'Modo Black Elegance', bg: '#0f172a', accent: '#eab308', pricebox: '#334155', text: '#ffffff' },
    { id: 'rosa', name: 'Rosa Liquidação', bg: '#be185d', accent: '#fbcfe8', pricebox: '#500724', text: '#ffffff' },
    { id: 'teal', name: 'Teal Limpeza', bg: '#0d9488', accent: '#99f6e4', pricebox: '#042f2e', text: '#ffffff' }
  ];

  const TEMPLATES_LIBRARY = [
    { id: 1, category: 'tradicional', title: 'Clássico Comercial', badge: 'OFERTA', seal: 'IMPERDÍVEL NESTA SEMANA', product: 'Cerveja Pilsen 350ml', descricao: 'Lata Fardinho c/ 12 unidades', moeda: 'R$', preco: '9,99', unidade: 'APENAS POR UN.', bgColor: '#1045b2', accentColor: '#ff7f05', priceBoxColor: '#ffdf00', textColor: '#ffffff', fonte: 'impact' },
    { id: 2, category: 'tradicional', title: 'Super Oferta Vermelha', badge: 'OFERTA', seal: 'IMPERDÍVEL', product: 'Arroz Branco Tipo 1', descricao: 'Pacote 5kg Selecionado', moeda: 'R$', preco: '24,90', unidade: 'CADA PACOTE', bgColor: '#dc2626', accentColor: '#facc15', priceBoxColor: '#1e293b', textColor: '#ffffff', fonte: 'montserrat' },
    { id: 3, category: 'alimentos', title: 'Grãos & Mercearia', badge: 'ESPECIAL', seal: 'QUALIDADE GARANTIDA', product: 'Feijão Carioca Tipo 1', descricao: 'Pacote 1kg', moeda: 'R$', preco: '7,49', unidade: 'KG / PCT', bgColor: '#b45309', accentColor: '#fef08a', priceBoxColor: '#451a03', textColor: '#ffffff', fonte: 'montserrat' },
    { id: 4, category: 'bebidas', title: 'Festival de Bebidas', badge: 'GELADA', seal: 'PREÇO BAIXO', product: 'Refrigerante Cola 2L', descricao: 'Garrafa Pet', moeda: 'R$', preco: '6,99', unidade: 'UNIDADE', bgColor: '#2563eb', accentColor: '#60a5fa', priceBoxColor: '#172554', textColor: '#ffffff', fonte: 'oswald' },
    { id: 5, category: 'limpeza', title: 'Limpeza Total', badge: 'ECONOMIA', seal: 'SUPER DESCONTO', product: 'Sabão em Pó 1,6kg', descricao: 'Rendimento Máximo', moeda: 'R$', preco: '18,50', unidade: 'CAIXA', bgColor: '#0d9488', accentColor: '#99f6e4', priceBoxColor: '#042f2e', textColor: '#ffffff', fonte: 'inter' },
    { id: 6, category: 'hortifruit', title: 'Hortifrúti Fresquinho', badge: 'FRESCO', seal: 'DIRETO DO CAMPO', product: 'Tomate Longa Vida', descricao: 'Selecionado Extra', moeda: 'R$', preco: '5,99', unidade: 'KG', bgColor: '#16a34a', accentColor: '#bef264', priceBoxColor: '#052e16', textColor: '#ffffff', fonte: 'montserrat' },
    { id: 7, category: 'acougue', title: 'Açougue Nobre', badge: 'AÇOUGUE', seal: 'QUALIDADE SUPREMA', product: 'Alcatra Bovina Resfriada', descricao: 'Peça a Vácuo', moeda: 'R$', preco: '39,90', unidade: 'KG', bgColor: '#991b1b', accentColor: '#fca5a5', priceBoxColor: '#450a0a', textColor: '#ffffff', fonte: 'impact' },
    { id: 8, category: 'padaria', title: 'Padaria & Confeitaria', badge: 'QUENTINHO', seal: 'SAINDO AGORA', product: 'Pão Francês Artesanal', descricao: 'Fresquinho o dia todo', moeda: 'R$', preco: '12,99', unidade: 'KG', bgColor: '#d97706', accentColor: '#fde68a', priceBoxColor: '#451a03', textColor: '#ffffff', fonte: 'oswald' },
    { id: 9, category: 'relampago', title: 'Oferta Relâmpago 24h', badge: 'RELÂMPAGO', seal: 'CORRE QUE ACABA', product: 'Leite Integral UHT 1L', descricao: 'Caixinha Longa Vida', moeda: 'R$', preco: '4,49', unidade: 'UNIDADE', bgColor: '#7c3aed', accentColor: '#ddd6fe', priceBoxColor: '#2e1065', textColor: '#ffffff', fonte: 'impact' },
    { id: 10, category: 'liquidacao', title: 'Feirão de Liquidação', badge: 'LIQUIDA', seal: 'QUEIMA DE ESTOQUE', product: 'Óleo de Soja 900ml', descricao: 'Garrafa Pet Refinado', moeda: 'R$', preco: '6,49', unidade: 'UNIDADE', bgColor: '#be185d', accentColor: '#fbcfe8', priceBoxColor: '#500724', textColor: '#ffffff', fonte: 'montserrat' },
    { id: 11, category: 'moderno', title: 'Moderno Black & Gold', badge: 'DESTAQUE', seal: 'EXCLUSIVO CLIENTE', product: 'Azeite de Oliva Extra 500ml', descricao: 'Vidro Importado', moeda: 'R$', preco: '29,90', unidade: 'UNIDADE', bgColor: '#0f172a', accentColor: '#eab308', priceBoxColor: '#334155', textColor: '#ffffff', fonte: 'inter' },
    { id: 12, category: 'alimentos', title: 'Cantinho do Café', badge: 'CAFÉ', seal: 'AROMA E SABOR', product: 'Café Torrado e Moído 500g', descricao: 'Embalagem a Vácuo', moeda: 'R$', preco: '14,99', unidade: 'PACOTE', bgColor: '#78350f', accentColor: '#fde68a', priceBoxColor: '#291304', textColor: '#ffffff', fonte: 'montserrat' }
  ];

  const CATEGORIES = [
    { id: 'todos', label: 'Todos' },
    { id: 'tradicional', label: 'Tradicionais' },
    { id: 'alimentos', label: 'Alimentos' },
    { id: 'bebidas', label: 'Bebidas' },
    { id: 'limpeza', label: 'Limpeza' },
    { id: 'hortifruit', label: 'Hortifrúti' },
    { id: 'acougue', label: 'Açougue' },
    { id: 'padaria', label: 'Padaria' },
    { id: 'relampago', label: 'Relâmpago' },
    { id: 'liquidacao', label: 'Liquidação' },
    { id: 'moderno', label: 'Modernos' }
  ];

  const MANUAL_TOPICS = [
    {
      id: 'logo-personalizada',
      num: '01',
      title: 'Adicionar, Trocar e Posicionar Logo',
      short: 'Clique na logo para trocar e arraste no cartaz',
      purpose: 'Permite inserir a logomarca da sua empresa, substituí-la com um clique a qualquer momento e movimentá-la livremente pela arte (na frente ou atrás de outros elementos).',
      where: 'Clique diretamente na imagem da logo no menu lateral esquerdo, no cartão "Logo do Estabelecimento" (bloco 01), no avatar do topo ou dê duplo clique na logo dentro do cartaz.',
      result: 'A nova logo aparece automaticamente no cartaz e na barra lateral, podendo ser arrastada para qualquer canto e ajustada em tamanho e camada.',
      steps: [
        'Clique diretamente sobre a imagem redonda da logo (no menu lateral, no bloco 01 ou dê duplo clique na logo dentro do cartaz).',
        'Na janela de arquivos que abrir automaticamente, selecione a imagem desejada (PNG, JPG ou WebP) e confirme.',
        'Para trocar por outra logo depois, basta clicar novamente sobre a imagem atual e escolher o novo arquivo.',
        'Para mover a logo no cartaz, arraste-a com o dedo ou mouse até a posição desejada.',
        'Use o controle deslizante "Tamanho da Logomarca" para aumentar ou diminuir, e clique em "Camada Logo: Frente / Atrás" para definir a sobreposição.'
      ],
      example: 'Exemplo prático: Você quer colocar a logo no canto superior direito ou como marca-d’água suave atrás do produto. Clique na logo para carregar o arquivo da sua loja, arraste-a até o local desejado no cartaz e clique em "Camada Logo: Atrás".'
    },
    {
      id: 'nome-comercio-oferta',
      num: '02',
      title: 'Editar Nome do Comércio e da Oferta',
      short: 'Altere o nome da loja e o título do cartaz',
      purpose: 'Personaliza o nome do seu estabelecimento em todo o sistema e define o título principal da campanha promocional no topo do cartaz.',
      where: 'No menu "Editar Arte", abra o bloco "02 · Comércio, Oferta, Preço e Tipografia".',
      result: 'O nome da loja atualiza instantaneamente na barra lateral, no topo, no rodapé e no nome do arquivo baixado.',
      steps: [
        'Localize a caixa "Identidade do Comércio" no topo do bloco 02.',
        'Digite o nome da sua empresa no campo "Nome do Comércio" e uma frase curta em "Subtítulo / Slogan".',
        'No campo "Nome / Título da Oferta", digite o título da promoção (ex: SUPER OFERTA, QUARTA VERDE ou FEIRÃO).',
        'No campo "Selo / Destaque", edite a faixa secundária logo abaixo do título.'
      ],
      example: 'Exemplo prático: Para criar um encarte de fim de semana do "Mercado Central", digite "Mercado Central" em Nome do Comércio, escreva "SÁBADO MALUCO" no Título da Oferta e "PREÇOS IMBATÍVEIS" no Selo.'
    },
    {
      id: 'criar-oferta',
      num: '03',
      title: 'Criar e Preencher uma Oferta',
      short: 'Cadastrar produto, descrição, preço e validade',
      purpose: 'Monta o cartaz promocional completo com nome do item, peso/quantidade, valor em destaque, unidade de venda e data de validade.',
      where: 'Tela "Editar Arte", nos campos principais do bloco "02 · Comércio, Oferta, Preço e Tipografia".',
      result: 'O cartaz é desenhado automaticamente em tempo real com ajuste inteligente de tamanho de letra para não cortar nenhum texto.',
      steps: [
        'No campo "Nome do Produto", digite o item em promoção (ex: Arroz Branco Tipo 1).',
        'Em "Descrição / Quantidade / Peso", informe detalhes complementares (ex: Pacote 5kg Selecionado).',
        'Confira a "Moeda" e digite o valor em "Preço Promocional" usando vírgula (ex: 24,90).',
        'Em "Unidade de Venda", escreva como o produto é vendido (ex: CADA PACOTE, KG, UNIDADE).',
        'Escolha a "Fonte Principal" e o alinhamento, e marque "Mostrar validade" se desejar exibir a data limite.'
      ],
      example: 'Exemplo prático: Produto: "Picanha Bovina Resfriada" | Descrição: "Peça a Vácuo" | Preço: "59,90" | Unidade: "O QUILO (KG)".'
    },
    {
      id: 'imagem-produto',
      num: '04',
      title: 'Adicionar e Posicionar Foto do Produto',
      short: 'Inserir PNG, redimensionar, mover e camadas',
      purpose: 'Adiciona a fotografia do produto no cartaz, permitindo arrastar, redimensionar e escolher se fica na frente ou atrás do preço e textos.',
      where: 'Tela "Editar Arte", no bloco "01 · Logomarca & Imagem do Produto", na área pontilhada "Inserir Imagem PNG do Produto".',
      result: 'A imagem do produto aparece no cartaz e pode ser movimentada livremente com o mouse ou toque na tela.',
      steps: [
        'Clique na caixa pontilhada "Inserir Imagem PNG do Produto" no bloco 01.',
        'Escolha a foto do produto no seu aparelho (preferencialmente com fundo transparente PNG).',
        'Arraste a foto do produto na prévia do cartaz para posicionar onde ficar melhor.',
        'Use a barra "Tamanho do Produto" (de 30% a 220%) para aumentar ou diminuir a foto.'
      ],
      example: 'Exemplo prático: Insira a foto de um fardo de cerveja, aumente o tamanho para 130% e arraste para o centro entre o nome e o quadro de preço.'
    },
    {
      id: 'paletas-cores',
      num: '05',
      title: 'Personalizar Cores e Paletas Prontas',
      short: 'Aplicar temas por setor ou ajustar cada cor',
      purpose: 'Altera o visual do cartaz com um clique usando combinações prontas de supermercado ou permite escolher cores individuais.',
      where: 'Tela "Editar Arte", no bloco "03 · Paletas & Swatches".',
      result: 'O fundo raiado, as faixas de título, o quadro de preço e os textos mudam de cor instantaneamente.',
      steps: [
        'Clique em qualquer uma das 8 paletas prontas para mudança rápida.',
        'Para ajuste fino, clique nos quadrados coloridos em "Ajuste Individual de Cores".',
        'Use "Restaurar Cores Originais do Modelo" para voltar ao padrão.'
      ],
      example: 'Exemplo prático: Vai anunciar frutas e verduras? Clique na paleta "Verde Hortifrúti".'
    },
    {
      id: 'biblioteca-modelos',
      num: '06',
      title: 'Usar a Biblioteca de Modelos Prontos',
      short: 'Filtrar por categoria e aplicar layouts prontos',
      purpose: 'Oferece 12 cartazes pré-configurados por departamento (Açougue, Padaria, Bebidas, Hortifrúti, Limpeza, etc.).',
      where: 'Clique em "Biblioteca de Modelos" no menu ou em "Modelos Prontos" no topo.',
      result: 'Ao clicar em um modelo, todos os textos, fontes e cores dele são carregados no editor.',
      steps: [
        'Acesse "Biblioteca de Modelos".',
        'Filtre pelo setor desejado usando os botões no topo.',
        'Clique no cartão do modelo escolhido para aplicá-lo imediatamente.'
      ],
      example: 'Exemplo prático: Clique em "Açougue", selecione "Açougue Nobre" e altere apenas o nome do corte e o valor.'
    },
    {
      id: 'salvar-editar-excluir',
      num: '07',
      title: 'Salvar, Reabrir, Editar e Excluir Ofertas',
      short: 'Gerenciar seu histórico de campanhas salvas',
      purpose: 'Guarda suas ofertas no navegador para reutilizá-las em promoções futuras.',
      where: 'Botão "Salvar Oferta na Biblioteca" no final do editor e aba "Ofertas Salvas".',
      result: 'Suas ofertas ficam listadas com nome, descrição, unidade e preço.',
      steps: [
        'Clique em "Salvar Oferta na Biblioteca" após preencher os dados.',
        'Abra "Ofertas Salvas" para visualizar, editar ou excluir campanhas.'
      ],
      example: 'Exemplo prático: Salve suas ofertas recorrentes e clique em "Editar" na semana seguinte para atualizar apenas o preço.'
    },
    {
      id: 'exportar-imprimir',
      num: '08',
      title: 'Baixar Imagem HD (PNG/JPG) e Imprimir',
      short: 'Exportar em 2400×1720px ou gerar PDF/Impressão',
      purpose: 'Gera o arquivo final do cartaz em alta definição (2400 × 1720 pixels) pronto para WhatsApp, TVs e impressão.',
      where: 'Painel "Exportar Arte Final", logo abaixo da prévia do cartaz.',
      result: 'O arquivo é baixado diretamente para o dispositivo ou enviado para impressão.',
      steps: [
        'Clique em "Baixar PNG" para qualidade máxima ou "Baixar JPG" para arquivo mais leve.',
        'Clique em "Imprimir / PDF" para imprimir ou salvar em PDF.'
      ],
      example: 'Exemplo prático: Baixe em PNG para divulgar nos grupos de ofertas do WhatsApp e Instagram.'
    }
  ];

  const defaults = {
    nomeComercio: 'Comercial Silva',
    subtituloComercio: 'Estúdio de Ofertas Pro',
    titulo: 'OFERTA',
    subtitulo: 'IMPERDÍVEL NESTA SEMANA',
    produto: 'Cerveja Pilsen 350ml',
    descricao: 'Lata Fardinho c/ 12 unidades',
    moeda: 'R$',
    preco: '9,99',
    unidade: 'APENAS POR UN.',
    fonte: 'inter',
    alinhamento: 'left',
    bgColor: '#1045b2',
    accentColor: '#ff7f05',
    priceBoxColor: '#ffdf00',
    textColor: '#ffffff',
    mostrarValidade: false,
    validade: ''
  };

  let savedOffers = loadJSON(STORE.ofertas, []);
  if (!Array.isArray(savedOffers)) savedOffers = [];

  let editId = null;
  let customLogo = null;
  let defaultLogo = null;
  let toastTimer = null;
  let draftTimer = null;
  let currentCategory = 'todos';
  let activeManualTopicId = MANUAL_TOPICS[0].id;

  const savedLogoLayout = loadJSON(STORE.logoLayout, null);
  let logoState = {
    x: savedLogoLayout?.x ?? 136,
    y: savedLogoLayout?.y ?? 137,
    scale: savedLogoLayout?.scale ?? 1.0,
    frontLayer: savedLogoLayout?.frontLayer ?? true,
    isDragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0
  };

  let productImgState = {
    image: null,
    dataUrl: null,
    x: 420,
    y: 540,
    scale: 1.0,
    frontLayer: true,
    isDragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0
  };

  function loadJSON(key, fallback) {
    try {
      const text = localStorage.getItem(key);
      return text ? JSON.parse(text) : fallback;
    } catch {
      return fallback;
    }
  }

  function storeJSON(key, object) {
    try {
      localStorage.setItem(key, JSON.stringify(object));
      return true;
    } catch {
      return false;
    }
  }

  function safeStorageGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function loadImage(source, done) {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => {};
    img.src = source;
  }

  function showToast(message, isError = false) {
    const toast = $('toast');
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.toggle('error', isError);
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
  }

  function persistLogoLayout() {
    storeJSON(STORE.logoLayout, {
      x: logoState.x,
      y: logoState.y,
      scale: logoState.scale,
      frontLayer: logoState.frontLayer
    });
  }

  function syncLogoUI(dataUrl) {
    if (dataUrl) {
      $('sidebar-logo-img').src = dataUrl;
      $('card-logo-img').src = dataUrl;
      const favicon = $('favicon-link');
      if (favicon) favicon.href = dataUrl;

      const avatarBtn = $('topbar-avatar-btn');
      if (avatarBtn) {
        avatarBtn.innerHTML = `<img src="${dataUrl}" alt="Logo do comércio">`;
      }
    }
  }

  function syncStoreBrandingUI(offer) {
    const storeName = (offer.nomeComercio || '').trim() || defaults.nomeComercio;
    const storeCaption = (offer.subtituloComercio || '').trim() || defaults.subtituloComercio;

    $('sidebar-store-name').textContent = storeName;
    $('sidebar-store-caption').textContent = storeCaption;
    $('topbar-store-name').textContent = storeName;
    $('active-template-tag').textContent = storeName;
    $('footer-store-name').textContent = `${storeName} · Estúdio de Ofertas`;
    $('sidebar-footer-note').textContent = `${storeName} · Exportação HD 2400×1720px sem marca-d'água`;
    document.title = `Editor de Ofertas | ${storeName}`;

    if (!customLogo) {
      const initials = storeName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'CS';
      const avatarBtn = $('topbar-avatar-btn');
      if (avatarBtn && !avatarBtn.querySelector('img')) {
        avatarBtn.textContent = initials;
      }
    }
  }

  // ==================================================
  // FORMULÁRIO E SINCRONIZAÇÃO
  // ==================================================
  function readForm() {
    const activeAlignBtn = document.querySelector('.align-btn.active');
    return {
      nomeComercio: $('nome-comercio').value,
      subtituloComercio: $('subtitulo-comercio').value,
      titulo: $('titulo').value.trim(),
      subtitulo: $('subtitulo').value.trim(),
      produto: $('produto').value.trim(),
      descricao: $('descricao').value.trim(),
      moeda: $('moeda').value.trim() || 'R$',
      preco: $('preco').value.trim(),
      unidade: $('unidade').value.trim(),
      fonte: $('fonte').value,
      alinhamento: activeAlignBtn ? activeAlignBtn.dataset.align : 'left',
      bgColor: $('color-bg').value,
      accentColor: $('color-accent').value,
      priceBoxColor: $('color-pricebox').value,
      textColor: $('color-text').value,
      mostrarValidade: $('mostrar-validade').checked,
      validade: $('validade').value
    };
  }

  function populateForm(offer) {
    const o = { ...defaults, ...offer };
    $('nome-comercio').value = o.nomeComercio;
    $('subtitulo-comercio').value = o.subtituloComercio;
    $('titulo').value = o.titulo;
    $('subtitulo').value = o.subtitulo;
    $('produto').value = o.produto;
    $('descricao').value = o.descricao || '';
    $('moeda').value = o.moeda || 'R$';
    $('preco').value = o.preco;
    $('unidade').value = o.unidade;
    $('fonte').value = o.fonte || 'inter';
    $('color-bg').value = o.bgColor;
    $('color-accent').value = o.accentColor;
    $('color-pricebox').value = o.priceBoxColor;
    $('color-text').value = o.textColor;
    $('mostrar-validade').checked = Boolean(o.mostrarValidade);
    $('validade').value = o.validade || '';
    $('validity-wrapper').hidden = !o.mostrarValidade;

    setAlignmentUI(o.alinhamento || 'left');
    syncStoreBrandingUI(o);
    renderPreview();
  }

  function setAlignmentUI(align) {
    document.querySelectorAll('.align-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.align === align);
    });
  }

  function getPrice(value) {
    const raw = String(value ?? '').replace(/R\$|\s/g, '');
    const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
    if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
    const number = Number(normalized);
    return Number.isFinite(number) && number >= 0 && number <= 999999.99 ? number : null;
  }

  function formatPrice(price) {
    if (price === null) return 'R$ --';
    return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function validate(offer) {
    if (!offer.produto) {
      showToast('Digite o nome do produto.', true);
      $('produto').focus();
      return false;
    }
    const value = getPrice(offer.preco);
    if (value === null || value <= 0) {
      showToast('Informe um preço válido. Exemplo: 9,99', true);
      $('preco').focus();
      return false;
    }
    return true;
  }

  // ==================================================
  // UTILITÁRIOS DE COR E DESENHO NO CANVAS
  // ==================================================
  function adjustHexBrightness(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, Math.max(0, (num >> 16) + amt));
    const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amt));
    const B = Math.min(255, Math.max(0, (num & 0x0000FF) + amt));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
  }

  function getContrastColor(hex) {
    const c = hex.replace('#', '');
    const r = parseInt(c.substr(0, 2), 16);
    const g = parseInt(c.substr(2, 2), 16);
    const b = parseInt(c.substr(4, 2), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 145 ? '#0f172a' : '#ffffff';
  }

  function roundedPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function fillRound(ctx, x, y, width, height, radius, fill) {
    ctx.fillStyle = fill;
    roundedPath(ctx, x, y, width, height, radius);
    ctx.fill();
  }

  function coverText(ctx, str, maxWidth, initialFont, minFont, fontFamily) {
    let font = initialFont;
    do {
      ctx.font = `900 ${font}px ${fontFamily}`;
      if (ctx.measureText(str).width <= maxWidth) break;
      font -= 2;
    } while (font > minFont);
    return Math.max(minFont, font);
  }

  function drawBackground(ctx, offer) {
    const topColor = offer.bgColor;
    const bottomColor = adjustHexBrightness(offer.bgColor, -22);
    const rayLight = adjustHexBrightness(offer.bgColor, 20);
    const rayDark = adjustHexBrightness(offer.bgColor, -35);

    const gradient = ctx.createLinearGradient(0, 0, 980, 860);
    gradient.addColorStop(0, topColor);
    gradient.addColorStop(0.58, bottomColor);
    gradient.addColorStop(1, topColor);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.16;
    const cx = 660, cy = 548;
    for (let i = 0; i < 23; i++) {
      const a1 = -Math.PI + (i * 2 * Math.PI) / 23;
      const a2 = a1 + (2 * Math.PI) / 46;
      const length = 2400;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * length, cy + Math.sin(a1) * length);
      ctx.lineTo(cx + Math.cos(a2) * length, cy + Math.sin(a2) * length);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? rayLight : rayDark;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLogo(ctx, offer, showGuide = false) {
    const logo = customLogo || defaultLogo;
    const size = BASE_LOGO_SIZE * logoState.scale;
    const radius = size / 2;
    const cx = logoState.x;
    const cy = logoState.y;
    const x = cx - radius;
    const y = cy - radius;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(10, radius - 1), 0, Math.PI * 2);
    ctx.fillStyle = '#0045a8';
    ctx.fill();
    ctx.restore();

    if (logo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      const ratio = Math.max(size / logo.width, size / logo.height);
      const wd = logo.width * ratio;
      const ht = logo.height * ratio;
      ctx.drawImage(logo, x + (size - wd) / 2, y + (size - ht) / 2, wd, ht);
      ctx.restore();
    } else {
      const fallbackLabel = ((offer.nomeComercio || 'LOJA').trim().split(/\s+/)[0] || 'LOJA').toUpperCase();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(28 * logoState.scale)}px ${FONTS.impact}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fallbackLabel, cx, cy);
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
    }

    if (showGuide && logoState.isDragging) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHeaders(ctx, offer) {
    const fontFamily = FONTS[offer.fonte] || FONTS.inter;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 7;
    fillRound(ctx, 280, 34, 882, 130, 32, offer.accentColor);
    ctx.restore();

    const title = (offer.titulo || 'OFERTA').toLocaleUpperCase('pt-BR');
    const titleSize = coverText(ctx, title, 780, 106, 38, fontFamily);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${titleSize}px ${fontFamily}`;
    ctx.fillStyle = getContrastColor(offer.accentColor);
    ctx.fillText(title, 721, 100);
    ctx.restore();

    const sealBg = offer.priceBoxColor === '#ffdf00' ? '#ffe100' : adjustHexBrightness(offer.accentColor, 18);
    fillRound(ctx, 430, 156, 580, 82, 20, sealBg);

    const subtitle = (offer.subtitulo || 'IMPERDÍVEL').toLocaleUpperCase('pt-BR');
    const fontSize = coverText(ctx, subtitle, 530, 48, 22, fontFamily);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = getContrastColor(sealBg);
    ctx.fillText(subtitle, 720, 198);
    ctx.restore();
  }

  function textLines(ctx, text, width) {
    const normalized = text.toLocaleUpperCase('pt-BR').replace(/\s+/g, ' ').trim();
    const words = normalized.split(' ');
    const lines = [];
    let line = '';
    for (let word of words) {
      while (ctx.measureText(word).width > width && word.length > 1) {
        let splitAt = word.length - 1;
        while (splitAt > 1 && ctx.measureText(word.slice(0, splitAt)).width > width) splitAt--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, splitAt));
        word = word.slice(splitAt);
      }
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= width) line = candidate;
      else { if (line) lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    return lines.length ? lines : ['PRODUTO'];
  }

  function drawProduct(ctx, offer) {
    const fontFamily = FONTS[offer.fonte] || FONTS.inter;
    const name = (offer.produto || 'NOME DO PRODUTO').trim();
    const desc = (offer.descricao || '').trim();
    const areaLeft = 40;
    const areaWidth = 450;
    const startY = 345;
    const availableHeight = desc ? 260 : 320;

    let anchorX = areaLeft;
    if (offer.alinhamento === 'center') anchorX = areaLeft + areaWidth / 2;
    else if (offer.alinhamento === 'right') anchorX = areaLeft + areaWidth;

    let font = 84;
    let lines = [];
    while (font >= 32) {
      ctx.font = `900 ${font}px ${fontFamily}`;
      lines = textLines(ctx, name, areaWidth);
      if (lines.length * font * 1.12 <= availableHeight && lines.length <= 5) break;
      font -= 2;
    }

    ctx.save();
    ctx.font = `900 ${font}px ${fontFamily}`;
    ctx.fillStyle = offer.textColor;
    ctx.textAlign = offer.alinhamento || 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 5;

    let lastY = startY;
    for (let i = 0; i < lines.length; i++) {
      lastY = startY + i * font * 1.12;
      ctx.fillText(lines[i], anchorX, lastY);
    }

    if (desc) {
      const descSize = coverText(ctx, desc.toUpperCase(), areaWidth, 34, 18, fontFamily);
      ctx.font = `700 ${descSize}px ${fontFamily}`;
      ctx.fillStyle = offer.textColor;
      ctx.globalAlpha = 0.92;
      ctx.fillText(desc.toUpperCase(), anchorX, lastY + 46);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    fillRound(ctx, 40, 718, 430, 8, 4, offer.accentColor);

    ctx.save();
    const unit = (offer.unidade || 'UNIDADE').toLocaleUpperCase('pt-BR');
    const unitSize = coverText(ctx, unit, 440, 48, 24, fontFamily);
    ctx.font = `900 ${unitSize}px ${fontFamily}`;
    ctx.fillStyle = offer.textColor;
    ctx.textAlign = offer.alinhamento || 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 2;
    ctx.fillText(unit, anchorX, 788);
    ctx.restore();
  }

  function drawPrice(ctx, offer) {
    const fontFamily = FONTS[offer.fonte] || FONTS.inter;
    const x = 522, y = 278, width = 638, height = 523;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    fillRound(ctx, x, y, width, height, 52, offer.priceBoxColor);

    ctx.lineWidth = 8;
    ctx.strokeStyle = offer.accentColor;
    roundedPath(ctx, x + 4, y + 4, width - 8, height - 8, 48);
    ctx.stroke();
    ctx.restore();

    const price = getPrice(offer.preco);
    const parts = (price ?? 0).toFixed(2).split('.');
    const integer = Number(parts[0]).toLocaleString('pt-BR');
    const decimal = ',' + parts[1];

    const maxRight = x + width - 38;
    const startX = x + 148;
    let wholeSize = 320, centSize = 152;
    let wholeWidth = 0, centsWidth = 0;

    while (wholeSize > 65) {
      ctx.font = `900 ${wholeSize}px ${fontFamily}`;
      wholeWidth = ctx.measureText(integer).width;
      ctx.font = `900 ${centSize}px ${fontFamily}`;
      centsWidth = ctx.measureText(decimal).width;
      if (startX + wholeWidth + 8 + centsWidth <= maxRight) break;
      wholeSize -= 4;
      centSize -= 2;
    }

    const priceTextColor = getContrastColor(offer.priceBoxColor);

    ctx.save();
    ctx.fillStyle = priceTextColor;
    ctx.font = `900 54px ${fontFamily}`;
    ctx.fillText(offer.moeda || 'R$', x + 38, y + 195);

    ctx.font = `900 ${wholeSize}px ${fontFamily}`;
    ctx.fillText(integer, startX, y + 375);

    ctx.font = `900 ${centSize}px ${fontFamily}`;
    ctx.fillText(decimal, startX + wholeWidth + 4, y + 260);
    ctx.restore();

    if (offer.mostrarValidade && offer.validade) {
      const components = offer.validade.split('-');
      if (components.length === 3) {
        const date = `${components[2]}/${components[1]}/${components[0]}`;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = priceTextColor;
        ctx.font = `800 24px ${fontFamily}`;
        ctx.fillText(`VÁLIDO ATÉ ${date}`, x + width / 2, y + height - 28);
        ctx.restore();
      }
    }
  }

  function drawProductPng(ctx, showGuide = false) {
    if (!productImgState.image) return;
    const img = productImgState.image;
    const baseHeight = 320;
    const ratio = img.width / img.height;
    const drawH = baseHeight * productImgState.scale;
    const drawW = drawH * ratio;
    const drawX = productImgState.x - drawW / 2;
    const drawY = productImgState.y - drawH / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    if (showGuide && productImgState.isDragging) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(drawX, drawY, drawW, drawH);
      ctx.restore();
    }
  }

  function drawBottomWaves(ctx, offer) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 822);
    ctx.bezierCurveTo(320, 842, 725, 818, 1200, 770);
    ctx.lineTo(1200, 860);
    ctx.lineTo(0, 860);
    ctx.closePath();
    ctx.fillStyle = offer.accentColor;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 838);
    ctx.bezierCurveTo(390, 856, 875, 825, 1200, 810);
    ctx.lineTo(1200, 860);
    ctx.lineTo(0, 860);
    ctx.closePath();
    ctx.fillStyle = offer.priceBoxColor;
    ctx.fill();
    ctx.restore();
  }

  function drawBanner(canvas, offer, scale = 1, isPreview = false) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    drawBackground(ctx, offer);

    if (!logoState.frontLayer) drawLogo(ctx, offer, isPreview);
    if (!productImgState.frontLayer) drawProductPng(ctx, isPreview);

    drawHeaders(ctx, offer);
    drawProduct(ctx, offer);
    drawPrice(ctx, offer);
    drawBottomWaves(ctx, offer);

    if (productImgState.frontLayer) drawProductPng(ctx, isPreview);
    if (logoState.frontLayer) drawLogo(ctx, offer, isPreview);

    ctx.restore();
  }

  function renderPreview() {
    const canvas = $('banner-canvas');
    if (canvas) drawBanner(canvas, readForm(), 1, true);
  }

  // ==================================================
  // ARRASTAR LOGO E IMAGEM PNG DIRETO NO CANVAS
  // ==================================================
  function setupCanvasDrag() {
    const canvas = $('banner-canvas');
    if (!canvas) return;

    function getCanvasCoords(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H
      };
    }

    function isInsideLogo(px, py) {
      const radius = (BASE_LOGO_SIZE * logoState.scale) / 2;
      const dx = px - logoState.x;
      const dy = py - logoState.y;
      return dx * dx + dy * dy <= radius * radius;
    }

    function isInsideProduct(px, py) {
      if (!productImgState.image) return false;
      const img = productImgState.image;
      const drawH = 320 * productImgState.scale;
      const drawW = drawH * (img.width / img.height);
      return (
        px >= productImgState.x - drawW / 2 &&
        px <= productImgState.x + drawW / 2 &&
        py >= productImgState.y - drawH / 2 &&
        py <= productImgState.y + drawH / 2
      );
    }

    canvas.addEventListener('pointerdown', (e) => {
      const pos = getCanvasCoords(e);
      const hitLogo = isInsideLogo(pos.x, pos.y);
      const hitProduct = isInsideProduct(pos.x, pos.y);

      if (hitLogo && (!hitProduct || logoState.frontLayer)) {
        logoState.isDragging = true;
        logoState.dragOffsetX = pos.x - logoState.x;
        logoState.dragOffsetY = pos.y - logoState.y;
        canvas.setPointerCapture(e.pointerId);
        renderPreview();
        return;
      }

      if (hitProduct) {
        productImgState.isDragging = true;
        productImgState.dragOffsetX = pos.x - productImgState.x;
        productImgState.dragOffsetY = pos.y - productImgState.y;
        canvas.setPointerCapture(e.pointerId);
        renderPreview();
        return;
      }

      if (hitLogo) {
        logoState.isDragging = true;
        logoState.dragOffsetX = pos.x - logoState.x;
        logoState.dragOffsetY = pos.y - logoState.y;
        canvas.setPointerCapture(e.pointerId);
        renderPreview();
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const pos = getCanvasCoords(e);
      if (logoState.isDragging) {
        logoState.x = Math.max(30, Math.min(W - 30, pos.x - logoState.dragOffsetX));
        logoState.y = Math.max(30, Math.min(H - 30, pos.y - logoState.dragOffsetY));
        renderPreview();
      } else if (productImgState.isDragging) {
        productImgState.x = Math.max(60, Math.min(W - 60, pos.x - productImgState.dragOffsetX));
        productImgState.y = Math.max(60, Math.min(H - 60, pos.y - productImgState.dragOffsetY));
        renderPreview();
      } else {
        const hover = isInsideLogo(pos.x, pos.y) || isInsideProduct(pos.x, pos.y);
        canvas.style.cursor = hover ? 'grab' : 'default';
      }
    });

    const stopDrag = () => {
      if (logoState.isDragging) {
        logoState.isDragging = false;
        persistLogoLayout();
        renderPreview();
      }
      if (productImgState.isDragging) {
        productImgState.isDragging = false;
        renderPreview();
      }
    };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);

    canvas.addEventListener('dblclick', (e) => {
      const pos = getCanvasCoords(e);
      if (isInsideLogo(pos.x, pos.y)) {
        $('logo-upload').click();
      }
    });
  }

  // ==================================================
  // CONTROLES DA LOGOMARCA
  // ==================================================
  document.querySelectorAll('.clickable-logo-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('logo-upload').click();
    });
  });

  $('logo-size-range').value = Math.round(logoState.scale * 100);
  $('logo-size-val').textContent = `${Math.round(logoState.scale * 100)}%`;
  $('btn-logo-layer').textContent = logoState.frontLayer ? 'Camada Logo: Frente' : 'Camada Logo: Atrás';

  $('logo-size-range').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    logoState.scale = val / 100;
    $('logo-size-val').textContent = `${val}%`;
    persistLogoLayout();
    renderPreview();
  });

  $('btn-logo-layer').addEventListener('click', () => {
    logoState.frontLayer = !logoState.frontLayer;
    $('btn-logo-layer').textContent = logoState.frontLayer ? 'Camada Logo: Frente' : 'Camada Logo: Atrás';
    persistLogoLayout();
    renderPreview();
    showToast(logoState.frontLayer ? 'Logo posicionada na frente dos elementos.' : 'Logo posicionada atrás dos elementos.');
  });

  $('btn-logo-reset-pos').addEventListener('click', () => {
    logoState.x = 136;
    logoState.y = 137;
    logoState.scale = 1.0;
    logoState.frontLayer = true;
    $('logo-size-range').value = 100;
    $('logo-size-val').textContent = '100%';
    $('btn-logo-layer').textContent = 'Camada Logo: Frente';
    persistLogoLayout();
    renderPreview();
    showToast('Posição e tamanho padrão da logo restaurados.');
  });

  $('logo-upload').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadImage(reader.result, (image) => {
      const mini = document.createElement('canvas');
      mini.width = 400;
      mini.height = 400;
      const context = mini.getContext('2d');
      const size = Math.min(image.width, image.height);
      context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 400, 400);
      const dataUrl = mini.toDataURL('image/png');
      customLogo = mini;
      try {
        localStorage.setItem(STORE.logo, dataUrl);
      } catch {
        // Ignora limite de quota
      }
      syncLogoUI(dataUrl);
      renderPreview();
      showToast('Logomarca aplicada com sucesso!');
    });
    reader.readAsDataURL(file);
    event.target.value = '';
  });

  // ==================================================
  // UPLOAD E CONTROLES DO PRODUTO PNG
  // ==================================================
  $('product-png-input').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      loadImage(reader.result, (img) => {
        productImgState.image = img;
        productImgState.dataUrl = reader.result;
        productImgState.x = 460;
        productImgState.y = 530;
        productImgState.scale = 1.0;
        $('product-img-size-range').value = 100;
        $('product-img-size-val').textContent = '100%';
        $('product-img-controls').hidden = false;
        $('product-img-badge').hidden = false;
        renderPreview();
        showToast('Imagem PNG inserida! Arraste-a livremente na arte.');
      });
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  });

  $('product-img-size-range').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    productImgState.scale = val / 100;
    $('product-img-size-val').textContent = `${val}%`;
    renderPreview();
  });

  $('btn-product-center').addEventListener('click', () => {
    productImgState.x = 480;
    productImgState.y = 520;
    renderPreview();
  });

  $('btn-product-layer').addEventListener('click', () => {
    productImgState.frontLayer = !productImgState.frontLayer;
    $('btn-product-layer').textContent = productImgState.frontLayer ? 'Camada: Frente' : 'Camada: Atrás';
    renderPreview();
  });

  $('btn-product-remove').addEventListener('click', () => {
    productImgState.image = null;
    productImgState.dataUrl = null;
    $('product-img-controls').hidden = true;
    $('product-img-badge').hidden = true;
    renderPreview();
    showToast('Imagem do produto removida.');
  });

  // ==================================================
  // PALETAS & SWATCHES + BIBLIOTECA DE MODELOS
  // ==================================================
  function renderSwatches() {
    const grid = $('palette-swatches-grid');
    grid.innerHTML = '';
    COLOR_SWATCHES.forEach((swatch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.innerHTML = `
        <span>${swatch.name}</span>
        <span class="swatch-dots">
          <span class="swatch-dot" style="background:${swatch.bg}"></span>
          <span class="swatch-dot" style="background:${swatch.accent}"></span>
          <span class="swatch-dot" style="background:${swatch.pricebox}"></span>
        </span>
      `;
      btn.addEventListener('click', () => {
        $('color-bg').value = swatch.bg;
        $('color-accent').value = swatch.accent;
        $('color-pricebox').value = swatch.pricebox;
        $('color-text').value = swatch.text;
        onFormChange();
        showToast(`Paleta "${swatch.name}" aplicada!`);
      });
      grid.appendChild(btn);
    });
  }

  $('reset-colors-btn').addEventListener('click', () => {
    $('color-bg').value = defaults.bgColor;
    $('color-accent').value = defaults.accentColor;
    $('color-pricebox').value = defaults.priceBoxColor;
    $('color-text').value = defaults.textColor;
    onFormChange();
    showToast('Cores originais restauradas.');
  });

  function renderLibrary() {
    const filterContainer = $('category-filters');
    filterContainer.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-btn ${currentCategory === cat.id ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        currentCategory = cat.id;
        renderLibrary();
      });
      filterContainer.appendChild(btn);
    });

    const grid = $('templates-grid');
    grid.innerHTML = '';
    const filtered = currentCategory === 'todos'
      ? TEMPLATES_LIBRARY
      : TEMPLATES_LIBRARY.filter((t) => t.category === currentCategory);

    filtered.forEach((tmpl) => {
      const card = document.createElement('div');
      card.className = 'template-card';
      card.innerHTML = `
        <div class="template-thumb" style="background:${tmpl.bgColor}">
          <div class="template-thumb-top">
            <span class="template-badge" style="background:${tmpl.accentColor}">${tmpl.badge}</span>
            <span class="template-cat">${tmpl.category}</span>
          </div>
          <div class="template-thumb-body">
            <div class="template-prod" style="color:${tmpl.textColor}">${tmpl.product}</div>
            <div class="template-price" style="color:${tmpl.priceBoxColor === '#1e293b' || tmpl.priceBoxColor === '#0f172a' || tmpl.priceBoxColor === '#451a03' ? tmpl.accentColor : tmpl.priceBoxColor}">
              ${tmpl.moeda} ${tmpl.preco}
            </div>
          </div>
        </div>
        <div class="template-card-footer">
          <span>${tmpl.title}</span>
          <button type="button" class="btn btn-primary btn-sm">Usar</button>
        </div>
      `;
      card.addEventListener('click', () => {
        const currentForm = readForm();
        populateForm({
          nomeComercio: currentForm.nomeComercio,
          subtituloComercio: currentForm.subtituloComercio,
          titulo: tmpl.badge,
          subtitulo: tmpl.seal,
          produto: tmpl.product,
          descricao: tmpl.descricao,
          moeda: tmpl.moeda,
          preco: tmpl.preco,
          unidade: tmpl.unidade,
          fonte: tmpl.fonte,
          bgColor: tmpl.bgColor,
          accentColor: tmpl.accentColor,
          priceBoxColor: tmpl.priceBoxColor,
          textColor: tmpl.textColor
        });
        $('active-template-tag').textContent = tmpl.title;
        storeJSON(STORE.rascunho, readForm());
        switchScreen('editor');
        showToast(`Modelo "${tmpl.title}" aplicado!`);
      });
      grid.appendChild(card);
    });
  }

  // ==================================================
  // MANUAL INTERATIVO (COMO USAR)
  // ==================================================
  function renderManual() {
    const topicsList = $('manual-topics-list');
    const detailPanel = $('manual-detail-panel');
    if (!topicsList || !detailPanel) return;

    topicsList.innerHTML = '';
    MANUAL_TOPICS.forEach((topic) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `manual-topic-btn ${topic.id === activeManualTopicId ? 'active' : ''}`;
      btn.innerHTML = `
        <span class="manual-topic-num">${topic.num}</span>
        <span class="manual-topic-text">
          <strong>${topic.title}</strong>
          <small>${topic.short}</small>
        </span>
      `;
      btn.addEventListener('click', () => {
        activeManualTopicId = topic.id;
        renderManual();
      });
      topicsList.appendChild(btn);
    });

    const currentIndex = MANUAL_TOPICS.findIndex((t) => t.id === activeManualTopicId);
    const topic = MANUAL_TOPICS[currentIndex >= 0 ? currentIndex : 0];
    const prevTopic = currentIndex > 0 ? MANUAL_TOPICS[currentIndex - 1] : null;
    const nextTopic = currentIndex < MANUAL_TOPICS.length - 1 ? MANUAL_TOPICS[currentIndex + 1] : null;

    detailPanel.innerHTML = `
      <div class="manual-detail-header">
        <div>
          <span class="manual-detail-badge">Guia Passo a Passo · Tópico ${topic.num} de ${String(MANUAL_TOPICS.length).padStart(2, '0')}</span>
          <h2>${topic.title}</h2>
          <p>${topic.purpose}</p>
        </div>
      </div>

      <div class="manual-info-grid">
        <div class="manual-info-card">
          <strong>Onde clicar para acessar</strong>
          <span>${topic.where}</span>
        </div>
        <div class="manual-info-card">
          <strong>Onde visualizar o resultado</strong>
          <span>${topic.result}</span>
        </div>
      </div>

      <div class="manual-block">
        <h3>Como usar — Passo a passo completo</h3>
        <ol class="manual-steps-list">
          ${topic.steps.map((step, idx) => `
            <li>
              <span class="step-bullet">${idx + 1}</span>
              <span>${step}</span>
            </li>
          `).join('')}
        </ol>
      </div>

      <div class="manual-example-box">
        <strong>Exemplo Prático de Uso</strong>
        <p>${topic.example}</p>
      </div>

      <div class="manual-detail-footer">
        <div style="display:flex; gap:8px;">
          ${prevTopic ? `<button type="button" class="btn btn-outline btn-sm" id="manual-prev-btn">← Anterior (${prevTopic.num})</button>` : ''}
          ${nextTopic ? `<button type="button" class="btn btn-outline btn-sm" id="manual-next-btn">Próximo (${nextTopic.num}) →</button>` : ''}
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="manual-try-now-btn">Testar esta função no Editor</button>
      </div>
    `;

    const prevBtn = $('manual-prev-btn');
    if (prevBtn && prevTopic) {
      prevBtn.addEventListener('click', () => {
        activeManualTopicId = prevTopic.id;
        renderManual();
      });
    }

    const nextBtn = $('manual-next-btn');
    if (nextBtn && nextTopic) {
      nextBtn.addEventListener('click', () => {
        activeManualTopicId = nextTopic.id;
        renderManual();
      });
    }

    const tryBtn = $('manual-try-now-btn');
    if (tryBtn) {
      tryBtn.addEventListener('click', () => {
        if (topic.id === 'biblioteca-modelos') switchScreen('library');
        else if (topic.id === 'salvar-editar-excluir') switchScreen('history');
        else switchScreen('editor');
      });
    }
  }

  // ==================================================
  // EVENTOS DO FORMULÁRIO E NAVEGAÇÃO
  // ==================================================
  function saveDraftSoon() {
    clearTimeout(draftTimer);
    $('save-status').textContent = 'Editando...';
    draftTimer = setTimeout(() => {
      const okay = storeJSON(STORE.rascunho, readForm());
      $('save-status').textContent = okay ? 'Rascunho salvo automaticamente' : 'Pré-visualização ativa';
    }, 350);
  }

  function onFormChange() {
    const current = readForm();
    syncStoreBrandingUI(current);
    renderPreview();
    saveDraftSoon();
  }

  [
    'nome-comercio',
    'subtitulo-comercio',
    'titulo',
    'subtitulo',
    'produto',
    'descricao',
    'moeda',
    'preco',
    'unidade',
    'fonte',
    'color-bg',
    'color-accent',
    'color-pricebox',
    'color-text',
    'validade'
  ].forEach((id) => {
    $(id).addEventListener('input', onFormChange);
    $(id).addEventListener('change', onFormChange);
  });

  document.querySelectorAll('.align-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setAlignmentUI(btn.dataset.align);
      onFormChange();
    });
  });

  $('mostrar-validade').addEventListener('change', () => {
    $('validity-wrapper').hidden = !$('mostrar-validade').checked;
    onFormChange();
  });

  function switchScreen(screen) {
    const captions = {
      editor: 'Editar Arte',
      library: 'Biblioteca de Modelos',
      history: 'Ofertas Salvas',
      help: 'Como Usar'
    };
    if (!Object.hasOwn(captions, screen)) return;

    Object.keys(captions).forEach((key) => {
      $(`screen-${key}`).hidden = key !== screen;
      const nav = $(`nav-${key}`);
      if (nav) {
        nav.classList.toggle('selected', key === screen);
      }
    });

    $('breadcrumb-page').textContent = captions[screen];
    if (screen === 'history') renderHistory();
    if (screen === 'library') renderLibrary();
    if (screen === 'help') renderManual();
    if (screen === 'editor') renderPreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  ['editor', 'library', 'history', 'help'].forEach((key) => {
    $(`nav-${key}`).addEventListener('click', () => switchScreen(key));
  });

  $('quick-library-btn').addEventListener('click', () => switchScreen('library'));
  $('back-to-editor-btn').addEventListener('click', () => switchScreen('editor'));
  $('go-editor').addEventListener('click', () => switchScreen('editor'));

  function updateCounts() {
    $('side-count').textContent = String(savedOffers.length);
    $('library-count').textContent = `(${savedOffers.length})`;
  }

  function renderHistory() {
    const list = $('history-list');
    list.innerHTML = '';
    updateCounts();

    if (!savedOffers.length) {
      list.innerHTML = `<div class="empty-state"><strong>Nenhuma oferta salva ainda.</strong><p>Salve suas ofertas no editor para reutilizá-las depois.</p></div>`;
      return;
    }

    savedOffers.forEach((entry) => {
      const item = document.createElement('article');
      item.className = 'history-item';
      item.innerHTML = `
        <div class="history-info">
          <strong>${entry.produto}</strong>
          <small>${entry.descricao || ''} · ${entry.unidade}</small>
        </div>
        <div class="history-actions">
          <span class="history-price">${formatPrice(getPrice(entry.preco))}</span>
          <button type="button" class="btn btn-outline btn-sm btn-edit">Editar</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-del">Excluir</button>
        </div>
      `;
      item.querySelector('.btn-edit').addEventListener('click', () => {
        editId = entry.id;
        populateForm(entry);
        switchScreen('editor');
        showToast('Oferta carregada!');
      });
      item.querySelector('.btn-del').addEventListener('click', () => {
        savedOffers = savedOffers.filter((o) => o.id !== entry.id);
        storeJSON(STORE.ofertas, savedOffers);
        renderHistory();
        showToast('Oferta excluída.');
      });
      list.appendChild(item);
    });
  }

  function newOffer() {
    const current = readForm();
    editId = null;
    populateForm({
      ...defaults,
      nomeComercio: current.nomeComercio || defaults.nomeComercio,
      subtituloComercio: current.subtituloComercio || defaults.subtituloComercio
    });
    switchScreen('editor');
    $('produto').focus();
  }

  $('clear-btn').addEventListener('click', newOffer);
  $('new-from-history').addEventListener('click', newOffer);

  $('form-oferta').addEventListener('submit', (event) => {
    event.preventDefault();
    const offer = readForm();
    if (!validate(offer)) return;

    const id = editId || `oferta-${Date.now()}`;
    const data = { ...offer, id, updatedAt: new Date().toISOString() };
    savedOffers = [data, ...savedOffers.filter((item) => item.id !== id)].slice(0, 100);
    storeJSON(STORE.ofertas, savedOffers);
    editId = id;
    updateCounts();
    $('save-status').textContent = 'Oferta salva na biblioteca';
    showToast('Oferta salva com sucesso!');
  });

  // ==================================================
  // EXPORTAÇÃO EM ALTA DEFINIÇÃO (2400x1720)
  // ==================================================
  function exportImage(format) {
    const offer = readForm();
    if (!validate(offer)) return;

    const output = document.createElement('canvas');
    output.width = W * EXPORT_SCALE;
    output.height = H * EXPORT_SCALE;
    drawBanner(output, offer, EXPORT_SCALE, false);

    const type = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const storeSlug = (offer.nomeComercio || 'oferta').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const prodSlug = (offer.produto || 'produto').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `${storeSlug}-${prodSlug}.${format}`;

    output.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      showToast(`Arquivo ${format.toUpperCase()} exportado em Alta Resolução!`);
    }, type, 0.95);
  }

  $('png-btn').addEventListener('click', () => exportImage('png'));
  $('jpg-btn').addEventListener('click', () => exportImage('jpg'));
  $('print-btn').addEventListener('click', () => {
    if (validate(readForm())) window.print();
  });

  // ==================================================
  // INICIALIZAÇÃO GERAL
  // ==================================================
  detectAndAdaptDevice();
  initIPTrialController();

  loadImage('assets/logo-comercial-silva.png', (image) => {
    defaultLogo = image;
    renderPreview();
  });

  const storedLogo = safeStorageGet(STORE.logo);
  if (storedLogo && storedLogo.startsWith('data:image/')) {
    syncLogoUI(storedLogo);
    loadImage(storedLogo, (image) => {
      customLogo = image;
      renderPreview();
    });
  }

  renderSwatches();
  renderLibrary();
  renderManual();
  setupCanvasDrag();
  updateCounts();

  const initialDraft = loadJSON(STORE.rascunho, defaults);
  populateForm(initialDraft && typeof initialDraft === 'object' ? initialDraft : defaults);
})();