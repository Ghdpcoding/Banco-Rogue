import { useEffect, useMemo, useState } from 'react'

const api = async (url, options = {}) => {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'Não foi possível concluir a solicitação.')
  return payload
}

const money = (cents = 0) => Number(cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dateTime = (value) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'
const shortDate = (value) => value ? new Date(value).toLocaleDateString('pt-BR') : '—'

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="/" aria-label="Banco Rogue — apresentação" onClick={(event) => { event.preventDefault(); window.dispatchEvent(new CustomEvent('rogue:navigate', { detail: '/' })) }}><span className="brand-word">ROGUE</span></a>
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M3.5 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function Icon({ name, size = 19 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    wallet: <><path d="M4 6.5h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2h14"/><path d="M16 12h5M5 6.5h13"/><circle cx="16" cy="12" r=".7" fill="currentColor"/></>,
    send: <><path d="m21 3-7.5 18-3.7-7.8L2 9.5 21 3Z"/><path d="M9.8 13.2 21 3"/></>,
    'arrow-up': <><path d="M12 19V5M5 12l7-7 7 7"/></>,
    'arrow-down': <><path d="M12 5v14m-7-7 7 7 7-7"/></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"/><path d="M8 8h8M8 12h8M8 16h4"/></>,
    chart: <><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/></>,
    bot: <><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M9 13h.01M15 13h.01M9 17h6M2 12h2m16 0h2"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    eyeoff: <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.8 10.8 0 0 0 3-.4"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></>,
    menu: <><path d="M3 6h18M3 12h18M3 18h18"/></>,
    flask: <><path d="M9 3h6M10 3v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3"/><path d="M8 15h8"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></>,
    piggy: <><path d="M19 10.5c0-2.5-2.8-4.5-7-4.5-3.6 0-6.5 1.5-7.2 3.8H3a1 1 0 0 0-1 1v3.4a1 1 0 0 0 1 1h1.6c.6 1.2 1.7 2.1 3.1 2.6V21h3v-2.7h3V21h3v-4.1c1.3-.8 2.2-2 2.2-3.4h1.6a1 1 0 0 0 1-1v-2h-2.5Z"/><path d="M7.5 10.5h.01M15 8.5V6a2 2 0 0 1 2-2h1"/></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3M9 13v1m6-1v1"/></>,
    crown: <><path d="m2 8 5 4 5-8 5 8 5-4-2 12H4L2 8Z"/><path d="M4 17h16"/></>,
    card: <><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20M6 15h4"/></>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 3l.7 1.3L7 5l-1.3.7L5 7l-.7-1.3L3 5l1.3-.7L5 3Z"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>
}

function HomePage() {
  const services = [
    { id: 'RF03 · RF04', icon: 'wallet', title: 'Sua conta, sem complicação.', description: 'Consulte suas contas, acompanhe o saldo e encontre seu histórico de movimentações em um só lugar.', tone: 'service-card-large' },
    { id: 'RF05', icon: 'send', title: 'Movimente com clareza.', description: 'Faça transferências entre contas Rogue com validações e confirmação de cada operação.' },
    { id: 'RF06', icon: 'receipt', title: 'Pagamentos organizados.', description: 'Registre pagamentos no ambiente demonstrativo e acompanhe o status de cada solicitação.' },
    { id: 'RF07', icon: 'chart', title: 'Entenda seus números.', description: 'Visualize indicadores e gráficos que ajudam a acompanhar sua rotina financeira.' },
    { id: 'RF08 · RF09', icon: 'bot', title: 'Uma ajuda a mais.', description: 'Explore o assistente Rogue e os resumos financeiros demonstrativos para conhecer seus hábitos.' },
    { id: 'RESERVA · CDI', icon: 'piggy', title: 'Guarde para seus planos.', description: 'Organize metas em cofrinhos e explore uma projeção didática vinculada ao CDI.' },
    { id: 'ROGUE SHOPPING', icon: 'bag', title: 'Vantagens em um só lugar.', description: 'Conheça ofertas e cupons demonstrativos de entretenimento, compras e bem-estar.' },
    { id: 'CARTÃO · MEMBRESIA', icon: 'card', title: 'Uma experiência com sua identidade.', description: 'Visualize seu cartão demonstrativo e escolha o plano Rogue que combina com você.' },
  ]

  const plans = [
    {
      name: 'Rogue Essencial',
      price: 'Gratuito',
      label: 'Para começar',
      description: 'O necessário para organizar sua vida financeira em um só lugar.',
      features: ['Conta e saldo', 'Extrato de movimentações', '1 cofrinho', 'Ofertas selecionadas'],
      action: 'Começar agora',
      featured: false,
    },
    {
      name: 'Rogue Pulse',
      price: 'R$ 14,90/mês',
      label: 'Mais possibilidades',
      description: 'Mais autonomia para guardar dinheiro e explorar benefícios.',
      features: ['Tudo do Essencial', 'Até 3 cofrinhos', 'Ofertas Pulse no shopping', 'Análises ampliadas'],
      action: 'Explorar a experiência',
      featured: true,
    },
    {
      name: 'Rogue Black',
      price: 'R$ 29,90/mês',
      label: 'Experiência completa',
      description: 'Mais espaço, benefícios e possibilidades no ecossistema Rogue.',
      features: ['Tudo do Pulse', 'Até 10 cofrinhos', 'Ofertas exclusivas Black', 'Cartão virtual especial'],
      action: 'Conhecer recursos',
      featured: false,
    },
  ]

  const goTo = (path) => window.dispatchEvent(new CustomEvent('rogue:navigate', { detail: path }))

  return (
    <main className="home-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="home-frame">
        <div className="topline">
          <Brand />
          <span className="topline-note">BANCO DIGITAL <span className="topline-dot" /> NOVAS POSSIBILIDADES</span>
        </div>

        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> FINANÇAS NO SEU RITMO</p>
            <h1 id="hero-title">Seu dinheiro.<br /><span>Suas regras.</span></h1>
            <p className="hero-description">Uma nova experiência para cuidar do que é seu. Mais clareza nas escolhas, mais controle no dia a dia.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="/cadastro" onClick={(event) => { event.preventDefault(); goTo('/cadastro') }}>Quero fazer parte <ArrowIcon /></a>
              <a className="button button-secondary" href="/login" onClick={(event) => { event.preventDefault(); goTo('/login') }}>Já tenho uma conta</a>
            </div>
            <div className="hero-footnote"><span className="status-dot" /><span>Simples por natureza. Feito para você.</span><a className="hero-demo-link" href="/login?next=lab" onClick={(event) => { event.preventDefault(); goTo('/login?next=lab') }}>Experimentar o Laboratório Rogue <ArrowIcon /></a></div>
          </div>
          <div className="visual-stage" aria-label="Identidade visual do Banco Rogue">
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="visual-disc" aria-hidden="true"><span className="disc-letter">R</span><div className="disc-grain" /></div>
            <div className="floating-note"><span className="note-symbol">↗</span><span className="note-label">SEU PRÓXIMO PASSO</span><strong>Começa aqui.</strong></div>
            <div className="visual-caption">UMA RELAÇÃO MAIS<br />SIMPLES COM O DINHEIRO.</div>
          </div>
        </section>

        <section className="home-intro-section" id="sobre" aria-labelledby="home-intro-title">
          <div className="home-section-kicker"><span>O JEITO ROGUE</span><span>01 — SIMPLICIDADE</span></div>
          <div className="home-intro-grid">
            <h2 id="home-intro-title">Menos ruído.<br /><span>Mais clareza.</span></h2>
            <p>O Rogue nasce de uma ideia simples: sua vida financeira deve ser fácil de entender. Reunimos as ferramentas essenciais em uma experiência direta, organizada e pensada para acompanhar seu ritmo.</p>
          </div>
          <div className="home-principles">
            <article className="home-principle"><span>01</span><strong>Transparência</strong><p>Informações organizadas para você saber onde está.</p></article>
            <article className="home-principle"><span>02</span><strong>Autonomia</strong><p>Recursos para consultar e movimentar sua conta.</p></article>
            <article className="home-principle"><span>03</span><strong>Intuição</strong><p>Uma navegação simples, sem etapas desnecessárias.</p></article>
          </div>
        </section>

        <section className="home-services-section" id="servicos" aria-labelledby="home-services-title">
          <div className="home-section-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> RECURSOS PARA O DIA A DIA</p>
              <h2 id="home-services-title">Tudo o que importa.<br /><span>No mesmo lugar.</span></h2>
            </div>
            <p>Do acompanhamento do saldo aos insights sobre suas movimentações: conheça os recursos que fazem parte da experiência Rogue.</p>
          </div>
          <div className="home-service-grid">
            {services.map((service, index) => (
              <article className={`home-service-card ${service.tone || ''}`} key={service.id} style={{ '--card-order': index }}>
                <div className="home-service-card-top"><span>{service.id}</span><span className="home-service-icon"><Icon name={service.icon} size={21} /></span></div>
                <div className="home-service-card-copy"><h3>{service.title}</h3><p>{service.description}</p></div>
                <span className="home-card-index">0{index + 1}</span>
              </article>
            ))}
          </div>
          <p className="home-section-footnote">Alguns recursos operam em modo demonstrativo nesta versão acadêmica.</p>
        </section>

        <section className="home-flow-section" aria-labelledby="home-flow-title">
          <div className="home-flow-copy">
            <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> UMA JORNADA DIRETA</p>
            <h2 id="home-flow-title">Começar é<br /><span>mais simples.</span></h2>
            <p>Entre no seu espaço, encontre o que precisa e acompanhe tudo com mais tranquilidade.</p>
            <a className="button button-light" href="/cadastro" onClick={(event) => { event.preventDefault(); goTo('/cadastro') }}>Criar minha conta <ArrowIcon /></a>
          </div>
          <div className="home-flow-steps">
            <article className="home-flow-step"><span>01</span><div><h3>Crie seu acesso</h3><p>Cadastre seus dados e configure seu perfil.</p></div><Icon name="user" size={20} /></article>
            <article className="home-flow-step"><span>02</span><div><h3>Conheça seu painel</h3><p>Veja seu saldo, suas contas e as opções disponíveis.</p></div><Icon name="grid" size={20} /></article>
            <article className="home-flow-step"><span>03</span><div><h3>Assuma o controle</h3><p>Consulte movimentações e explore as ferramentas Rogue.</p></div><Icon name="arrow-up" size={20} /></article>
          </div>
          <div className="home-flow-orbit" aria-hidden="true" />
        </section>

        <section className="home-plans-section" id="planos" aria-labelledby="home-plans-title">
          <div className="home-section-heading home-plans-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> ESCOLHA SUA EXPERIÊNCIA</p>
              <h2 id="home-plans-title">Um Rogue para<br /><span>cada momento.</span></h2>
            </div>
            <p>Três formas de conhecer os recursos da plataforma. Escolha o caminho que combina com o que você deseja explorar.</p>
          </div>
          <div className="home-welcome-offer">
            <div className="home-welcome-offer-copy">
              <span>CONVITE DE BOAS-VINDAS</span>
              <strong>Seu próximo passo começa por aqui.</strong>
              <p>Crie seu acesso e explore a experiência Rogue no ambiente demonstrativo, sem cobrança.</p>
            </div>
            <a href="/cadastro" onClick={(event) => { event.preventDefault(); goTo('/cadastro') }}>Abrir meu acesso <ArrowIcon /></a>
          </div>
          <div className="home-plan-grid">
            {plans.map((plan, index) => (
              <article className={`home-plan-card ${plan.featured ? 'home-plan-featured' : ''}`} key={plan.name}>
                <div className="home-plan-top"><span>{plan.label}</span>{plan.featured && <span className="home-plan-mark">DESTAQUE</span>}</div>
                <h3>{plan.name}</h3>
                <p className="home-plan-price">{plan.price}</p>
                <p className="home-plan-description">{plan.description}</p>
                <div className="home-plan-divider" />
                <ul>{plan.features.map((feature) => <li key={feature}><Icon name="check" size={15} />{feature}</li>)}</ul>
                <a className={plan.featured ? 'home-plan-link home-plan-link-primary' : 'home-plan-link'} href="/cadastro" onClick={(event) => { event.preventDefault(); goTo('/cadastro') }}>{plan.action}<ArrowIcon /></a>
                <span className="home-plan-number">0{index + 1}</span>
              </article>
            ))}
          </div>
          <p className="home-plans-disclaimer">Valores, planos, benefícios e ofertas são ilustrativos. Não há contratação, cobrança ou parceria comercial real nesta versão acadêmica.</p>
        </section>

        <section className="home-security-section" aria-labelledby="home-security-title">
          <div className="home-security-symbol"><Icon name="shield" size={34} /></div>
          <div className="home-security-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> CUIDADO EM CADA ETAPA</p>
            <h2 id="home-security-title">Confiança também<br /><span>é clareza.</span></h2>
            <p>O ambiente Rogue organiza o acesso por perfil, protege as senhas com hash e registra eventos importantes para consulta e auditoria.</p>
          </div>
          <div className="home-security-points">
            <div><span>01</span><strong>Acesso por perfil</strong><p>Áreas distintas para cliente e administrador.</p></div>
            <div><span>02</span><strong>Senhas protegidas</strong><p>Credenciais não são armazenadas em texto puro.</p></div>
            <div><span>03</span><strong>Registro de ações</strong><p>Histórico demonstrativo de operações e eventos.</p></div>
          </div>
        </section>

        <section className="home-faq-section" aria-labelledby="home-faq-title">
          <div className="home-faq-heading">
            <p className="eyebrow"><span className="eyebrow-line" /> ANTES DE COMEÇAR</p>
            <h2 id="home-faq-title">Algumas respostas<br /><span>importantes.</span></h2>
          </div>
          <div className="home-faq-list">
            <details className="home-faq-item"><summary>O Banco Rogue é uma instituição financeira real?<span>+</span></summary><p>Não. O Banco Rogue é um projeto acadêmico demonstrativo. Não realiza custódia de dinheiro, não oferece crédito e não processa pagamentos reais.</p></details>
            <details className="home-faq-item"><summary>Os pagamentos e transferências são reais?<span>+</span></summary><p>As transferências acontecem entre contas internas fictícias da demonstração. Os pagamentos são registros simulados, sem conexão com instituições ou gateways externos.</p></details>
            <details className="home-faq-item"><summary>Como posso experimentar a plataforma?<span>+</span></summary><p>Você pode criar um cadastro ou entrar com uma conta de demonstração para conhecer os painéis e os recursos disponíveis.</p></details>
            <details className="home-faq-item"><summary>Os planos possuem cobrança?<span>+</span></summary><p>Não. A seleção dos planos no ambiente acadêmico é simulada. Não há contratação, cobrança ou benefício comercial efetivo.</p></details>
          </div>
        </section>

        <section className="home-final-cta" aria-labelledby="home-final-title">
          <span className="home-final-orbit home-final-orbit-one" />
          <span className="home-final-orbit home-final-orbit-two" />
          <div className="home-final-content">
            <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> SEU PRÓXIMO PASSO</p>
            <h2 id="home-final-title">Vamos fazer<br /><span>parte disso?</span></h2>
            <p>Conheça o ambiente Rogue e descubra uma nova forma de acompanhar sua vida financeira.</p>
            <div className="hero-actions">
              <a className="button button-light" href="/cadastro" onClick={(event) => { event.preventDefault(); goTo('/cadastro') }}>Criar uma conta <ArrowIcon /></a>
              <a className="home-final-login" href="/login" onClick={(event) => { event.preventDefault(); goTo('/login') }}>Já sou cliente <ArrowIcon /></a>
            </div>
          </div>
          <div className="home-final-stamp"><span>ROGUE</span><strong>R</strong><small>SEU DINHEIRO.<br />SUAS REGRAS.</small></div>
        </section>

        <footer className="home-footer home-footer-expanded">
          <span>© 2026 BANCO ROGUE</span>
          <div className="home-footer-links"><a href="#sobre">SOBRE</a><a href="#servicos">SERVIÇOS</a><a href="#planos">EXPERIÊNCIAS</a></div>
          <span className="footer-center">O ESSENCIAL, BEM FEITO.</span>
          <a href="/login" onClick={(event) => { event.preventDefault(); goTo('/login') }}>ACESSAR CONTA <ArrowIcon /></a>
        </footer>
        <p className="home-disclaimer">BANCO ROGUE É UM PROJETO ACADÊMICO DEMONSTRATIVO. NÃO É UMA INSTITUIÇÃO FINANCEIRA E NÃO OFERECE SERVIÇOS FINANCEIROS REAIS.</p>
      </div>
    </main>
  )
}

function AuthPage({ mode, onAuthenticated }) {
  const isRegister = mode === 'cadastro'
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    if (isRegister && form.password !== form.confirmPassword) {
      setNotice('As senhas não coincidem.')
      return
    }
    setBusy(true)
    try {
      const payload = isRegister
        ? await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: form.name, email: form.email, password: form.password }) })
        : await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) })
      onAuthenticated(payload.user)
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-side">
        <Brand light />
        <div className="auth-message">
          <span className="eyebrow eyebrow-light">BANCO ROGUE</span>
          <h1>{isRegister ? <>O começo de<br />uma nova relação<br />com seu dinheiro.</> : <>Bom ter você<br />de volta.</>}</h1>
          <p>{isRegister ? 'Abra as portas para uma experiência financeira mais simples.' : 'Seu espaço financeiro, com tudo no seu lugar.'}</p>
        </div>
        <span className="auth-side-foot">SEU DINHEIRO. SUAS REGRAS.</span>
      </div>
      <div className="auth-content">
        <div className="auth-top"><a href="/" className="back-link" onClick={(event) => { event.preventDefault(); window.dispatchEvent(new CustomEvent('rogue:navigate', { detail: '/' })) }}>← Voltar para a apresentação</a></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          <span className="eyebrow">{isRegister ? 'COMECE POR AQUI' : 'ÁREA DE ACESSO'}</span>
          <h2>{isRegister ? 'Criar sua conta' : 'Acessar sua conta'}</h2>
          <p className="auth-intro">{isRegister ? 'Preencha seus dados para dar o primeiro passo.' : 'Informe seus dados para continuar.'}</p>
          {isRegister && <label>Nome completo<input type="text" name="name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Como podemos chamar você?" autoComplete="name" minLength="3" required /></label>}
          <label>E-mail<input type="email" name="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="seu@email.com" autoComplete="email" required /></label>
          <label>Senha<span className="password-field"><input type={showPassword ? 'text' : 'password'} name="password" value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="Digite sua senha" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength="10" required /><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}><Icon name={showPassword ? 'eyeoff' : 'eye'} size={17} /></button></span></label>
          {isRegister && <label>Confirmar senha<span className="password-field"><input type={showConfirm ? 'text' : 'password'} name="confirmPassword" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} placeholder="Repita sua senha" autoComplete="new-password" minLength="10" required /><button type="button" className="password-toggle" onClick={() => setShowConfirm((value) => !value)} aria-label={showConfirm ? 'Ocultar senha' : 'Mostrar senha'}><Icon name={showConfirm ? 'eyeoff' : 'eye'} size={17} /></button></span></label>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Aguarde...' : isRegister ? 'Criar conta' : 'Entrar'} <ArrowIcon /></button>
          {notice && <p className="form-notice" role="alert">{notice}</p>}
          <p className="auth-switch">{isRegister ? 'Já tem uma conta?' : 'Ainda não faz parte?'} <a href={isRegister ? '/login' : '/cadastro'} onClick={(event) => { event.preventDefault(); window.dispatchEvent(new CustomEvent('rogue:navigate', { detail: isRegister ? '/login' : '/cadastro' })) }}>{isRegister ? 'Fazer login' : 'Criar conta'}</a></p>
          {!isRegister && <p className="auth-hint">Acesso de demonstração para cliente e administrador. As credenciais iniciais estão disponíveis com o responsável pelo projeto.</p>}
        </form>
        <p className="auth-legal">Banco Rogue · Ambiente acadêmico demonstrativo</p>
      </div>
    </main>
  )
}

const clientNavigation = [
  { id: 'overview', label: 'Visão geral', icon: 'grid' },
  { id: 'lab', label: 'Laboratório Rogue', icon: 'flask' },
  { id: 'accounts', label: 'Contas', icon: 'wallet' },
  { id: 'card', label: 'Meu cartão', icon: 'card' },
  { id: 'transfers', label: 'Transferências', icon: 'send' },
  { id: 'payments', label: 'Pagamentos', icon: 'receipt' },
  { id: 'transactions', label: 'Movimentações', icon: 'clock' },
  { id: 'savings', label: 'Cofrinho & CDI', icon: 'piggy' },
  { id: 'shopping', label: 'Shopping Rogue', icon: 'bag' },
  { id: 'plans', label: 'Planos Rogue', icon: 'crown' },
  { id: 'assistant', label: 'Assistente Rogue', icon: 'bot' },
  { id: 'insights', label: 'Análise financeira', icon: 'chart' },
  { id: 'profile', label: 'Meu perfil', icon: 'user' },
]

const adminNavigation = [
  { id: 'overview', label: 'Visão geral', icon: 'grid' },
  { id: 'lab', label: 'Laboratório Rogue', icon: 'flask' },
  { id: 'users', label: 'Usuários', icon: 'users' },
  { id: 'accounts', label: 'Contas', icon: 'wallet' },
  { id: 'transactions', label: 'Movimentações', icon: 'receipt' },
  { id: 'audit', label: 'Auditoria', icon: 'shield' },
]

const titles = {
  overview: 'Visão geral', accounts: 'Minhas contas', card: 'Meu cartão', transfers: 'Transferências', payments: 'Pagamentos',
  transactions: 'Movimentações', savings: 'Cofrinho & CDI', shopping: 'Shopping Rogue', plans: 'Planos Rogue',
  assistant: 'Assistente Rogue', insights: 'Análise financeira', profile: 'Meu perfil',
  users: 'Gerenciamento de usuários', audit: 'Registro de auditoria', lab: 'Laboratório Rogue',
}

function DashboardPage({ user, onLogout, onUserUpdated }) {
  const isAdmin = user.role === 'admin'
  const navigation = isAdmin ? adminNavigation : clientNavigation
  const [activeView, setActiveView] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('view')
    return navigation.some((item) => item.id === requested) ? requested : 'overview'
  })
  const [dashboard, setDashboard] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [insights, setInsights] = useState(null)
  const [users, setUsers] = useState([])
  const [audit, setAudit] = useState([])
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const notify = (message) => {
    setToast(message)
    window.clearTimeout(notify.timer)
    notify.timer = window.setTimeout(() => setToast(''), 4500)
  }

  async function loadDashboard() {
    const data = await api('/api/dashboard')
    setDashboard(data)
  }

  async function loadAccounts() {
    const data = await api('/api/accounts')
    setAccounts(data.accounts || [])
  }

  async function loadTransactions() {
    const data = await api('/api/transactions')
    setTransactions(data.transactions || [])
  }

  async function loadInsights() {
    if (isAdmin) return
    const data = await api('/api/insights')
    setInsights(data.insights)
  }

  async function refreshData() {
    try {
      await Promise.all([loadDashboard(), loadAccounts(), loadTransactions(), loadInsights()])
    } catch (error) {
      notify(error.message)
    }
  }

  useEffect(() => {
    let mounted = true
    setLoading(true)
    Promise.all([api('/api/dashboard'), api('/api/accounts'), api('/api/transactions'), isAdmin ? Promise.resolve(null) : api('/api/insights')])
      .then(([dash, accountData, transactionData, insightData]) => {
        if (!mounted) return
        setDashboard(dash)
        setAccounts(accountData.accounts || [])
        setTransactions(transactionData.transactions || [])
        setInsights(insightData?.insights || null)
      })
      .catch((error) => notify(error.message))
      .finally(() => mounted && setLoading(false))
    return () => { mounted = false }
  }, [user.id])

  useEffect(() => {
    if (activeView === 'users' && isAdmin) api('/api/admin/users').then((data) => setUsers(data.users || [])).catch((error) => notify(error.message))
    if (activeView === 'accounts') loadAccounts().catch((error) => notify(error.message))
    if (activeView === 'transactions') loadTransactions().catch((error) => notify(error.message))
    if (activeView === 'audit' && isAdmin) api('/api/admin/audit').then((data) => setAudit(data.logs || [])).catch((error) => notify(error.message))
    if (activeView === 'insights' && !isAdmin) loadInsights().catch((error) => notify(error.message))
  }, [activeView])

  const chooseView = (view) => {
    setActiveView(view)
    setMobileNavOpen(false)
  }

  async function handleTransfer(payload) {
    const data = await api('/api/transfers', { method: 'POST', body: JSON.stringify(payload) })
    notify(`Transferência concluída · ${data.transfer.reference}`)
    await refreshData()
  }

  async function handlePayment(payload) {
    const data = await api('/api/payments', { method: 'POST', body: JSON.stringify(payload) })
    notify(`Pagamento demonstrativo registrado · ${data.payment.reference}`)
    await refreshData()
  }

  async function handleCreateAccount() {
    const data = await api('/api/accounts', { method: 'POST', body: JSON.stringify({}) })
    notify(`Nova conta criada · ${data.account.accountNumber}`)
    await refreshData()
  }

  async function handleAdminUserStatus(id, active) {
    await api(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) })
    setUsers((current) => current.map((item) => item.id === id ? { ...item, active } : item))
    notify(active ? 'Acesso do usuário reativado.' : 'Acesso do usuário desativado.')
    await loadDashboard()
  }

  async function handleAccountStatus(id, status) {
    await api(`/api/admin/accounts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
    await loadAccounts()
    await loadDashboard()
    notify('Status da conta atualizado.')
  }

  async function handleLogout() {
    try { await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) }) } catch { }
    onLogout()
  }

  return (
    <main className="app-shell">
      <aside className={`app-sidebar ${mobileNavOpen ? 'is-open' : ''}`}>
        <div className="sidebar-brand"><Brand /><span>INTERNET BANKING</span></div>
        <div className="sidebar-user"><div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div><div><strong>{user.name}</strong><span>{isAdmin ? 'Administrador' : 'Conta pessoal'}</span></div></div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          <span className="nav-overline">MENU PRINCIPAL</span>
          {navigation.map((item) => <button type="button" className={`nav-item ${activeView === item.id ? 'active' : ''}`} key={item.id} onClick={() => chooseView(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{activeView === item.id && <i />}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-security"><Icon name="shield" size={17} /><span><strong>Ambiente protegido</strong><small>Conexão demonstrativa</small></span></div>
          <button type="button" className="logout-button" onClick={handleLogout}><Icon name="logout" /><span>Sair da conta</span></button>
          <span className="sidebar-version">ROGUE BANKING · V2.5</span>
        </div>
      </aside>
      {mobileNavOpen && <button className="sidebar-backdrop" aria-label="Fechar menu" onClick={() => setMobileNavOpen(false)} />}
      <section className="app-main">
        <header className="app-topbar">
          <button className="mobile-menu-button" type="button" onClick={() => setMobileNavOpen((value) => !value)} aria-label="Abrir menu"><Icon name="menu" /></button>
          <div><span className="topbar-kicker">{isAdmin ? 'ÁREA ADMINISTRATIVA' : 'SEU ESPAÇO FINANCEIRO'}</span><h1>{titles[activeView] || 'Visão geral'}</h1></div>
          <div className="topbar-right"><span className="topbar-date">{new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span><div className="topbar-avatar">{user.name.slice(0, 1).toUpperCase()}</div></div>
        </header>
        <div className="app-content">
          {loading ? <div className="loading-panel"><span className="loading-spinner" />Organizando seu espaço...</div> : <>
            {activeView === 'overview' && (isAdmin
              ? <AdminOverview data={dashboard} onChoose={chooseView} />
              : <ClientOverview user={user} data={dashboard} transactions={transactions} onChoose={chooseView} />)}
            {activeView === 'accounts' && <AccountsView accounts={accounts} isAdmin={isAdmin} onCreate={handleCreateAccount} onStatus={handleAccountStatus} />}
            {activeView === 'card' && !isAdmin && <CardView user={user} accounts={accounts} />}
            {activeView === 'savings' && !isAdmin && <SavingsView onRefresh={refreshData} notify={notify} />}
            {activeView === 'shopping' && !isAdmin && <ShoppingView notify={notify} />}
            {activeView === 'plans' && !isAdmin && <PlansView notify={notify} />}
            {activeView === 'transfers' && <TransferView accounts={accounts} onSubmit={handleTransfer} />}
            {activeView === 'payments' && <PaymentView onSubmit={handlePayment} />}
            {activeView === 'transactions' && <TransactionsView transactions={transactions} isAdmin={isAdmin} />}
            {activeView === 'assistant' && <AssistantView />}
            {activeView === 'insights' && <InsightsView insights={insights} />}
            {activeView === 'profile' && <ProfileView user={user} onSaved={(updated) => { onUserUpdated(updated); notify(`Perfil atualizado: ${updated.name}`) }} />}
            {activeView === 'users' && <UsersView users={users} onRefresh={async () => { const data = await api('/api/admin/users'); setUsers(data.users || []); await loadDashboard() }} onStatus={handleAdminUserStatus} />}
            {activeView === 'audit' && <AuditView logs={audit} />}
            {activeView === 'lab' && <DemoLabView user={user} notify={notify} />}
          </>}
        </div>
        <footer className="app-footer"><span>© 2026 BANCO ROGUE</span><span>O ESSENCIAL, BEM FEITO.</span><span>AMBIENTE ACADÊMICO · NÃO É UMA INSTITUIÇÃO FINANCEIRA REAL</span></footer>
      </section>
      {toast && <div className="toast-message" role="status"><Icon name="check" size={17} />{toast}</div>}
    </main>
  )
}

function StatCard({ label, value, detail, icon, tone = 'plain' }) {
  return <article className={`stat-card stat-${tone}`}><div className="stat-card-top"><span>{label}</span><span className="stat-icon"><Icon name={icon || 'chart'} size={18} /></span></div><strong>{value}</strong><small>{detail}</small></article>
}

function ClientOverview({ user, data, transactions, onChoose }) {
  const [balanceVisible, setBalanceVisible] = useState(true)
  const account = data?.accounts?.[0]
  return <div className="view-stack">
    <div className="welcome-row"><div><p className="section-eyebrow">BEM-VINDO DE VOLTA</p><h2>Olá, {user.name.split(' ')[0]}.</h2><p>Seu dinheiro, suas regras. Veja o que está acontecendo hoje.</p></div><span className="account-status"><i /> CONTA ATIVA</span></div>
    <div className="client-overview-grid">
      <section className="balance-card"><div className="balance-card-top"><span>SALDO DISPONÍVEL</span><button type="button" onClick={() => setBalanceVisible((value) => !value)} aria-label={balanceVisible ? 'Ocultar saldo' : 'Mostrar saldo'}><Icon name={balanceVisible ? 'eye' : 'eyeoff'} size={18} /></button></div><strong>{balanceVisible ? money(data?.balanceCents || 0) : 'R$ ••••••'}</strong><p>Saldo consolidado das suas contas ativas</p><div className="balance-card-bottom"><span>AGÊNCIA {account?.branch || '0001'}</span><span>CONTA {account?.accountNumber || '—'}</span></div><div className="balance-card-orbit" /></section>
      <section className="quick-actions-card"><div className="card-heading"><div><span className="section-eyebrow">ATALHOS</span><h3>O que você precisa?</h3></div></div><div className="quick-actions-grid"><button type="button" onClick={() => onChoose('transfers')}><span><Icon name="send" /></span><strong>Transferir</strong><small>Envie valores</small></button><button type="button" onClick={() => onChoose('payments')}><span><Icon name="receipt" /></span><strong>Pagar</strong><small>Registre contas</small></button><button type="button" onClick={() => onChoose('transactions')}><span><Icon name="clock" /></span><strong>Extrato</strong><small>Veja atividades</small></button><button type="button" onClick={() => onChoose('insights')}><span><Icon name="chart" /></span><strong>Analisar</strong><small>Entenda seus gastos</small></button></div></section>
    </div>
    <div className="stat-grid"><StatCard label="Entradas no histórico" value={money(data?.insights?.incomingCents || 0)} detail="Créditos registrados" icon="arrow-up" tone="green"/><StatCard label="Saídas no histórico" value={money(data?.insights?.outgoingCents || 0)} detail="Débitos registrados" icon="arrow-down" tone="brown"/><StatCard label="Contas ativas" value={data?.accounts?.length || 0} detail="Sob seu gerenciamento" icon="wallet" /></div>
    <section className="content-card"><div className="card-heading"><div><span className="section-eyebrow">ATIVIDADE RECENTE</span><h3>Últimas movimentações</h3></div><button className="text-action" type="button" onClick={() => onChoose('transactions')}>Ver extrato <ArrowIcon /></button></div><TransactionTable transactions={transactions.slice(0, 5)} /></section>
    <div className="insight-strip"><div className="insight-strip-icon"><Icon name="chart" size={21}/></div><div><span className="section-eyebrow">ROGUE INSIGHTS</span><strong>Tenha uma visão mais clara dos seus hábitos.</strong><p>Veja tendências e sugestões a partir das movimentações registradas.</p></div><button type="button" className="icon-action" onClick={() => onChoose('insights')}><ArrowIcon /></button></div>
  </div>
}

function AdminOverview({ data, onChoose }) {
  const overview = data?.overview || {}
  return <div className="view-stack">
    <div className="welcome-row"><div><p className="section-eyebrow">VISÃO PRIVILEGIADA</p><h2>Painel administrativo.</h2><p>Indicadores gerais e acompanhamento das operações do Banco Rogue.</p></div><span className="admin-status"><Icon name="shield" size={15}/> ACESSO ADMINISTRADOR</span></div>
    <div className="admin-stats-grid"><StatCard label="Clientes ativos" value={overview.users ?? 0} detail={`${overview.admins ?? 0} perfis administrativos`} icon="users" tone="green"/><StatCard label="Contas ativas" value={overview.accounts ?? 0} detail={`${overview.blockedAccounts ?? 0} contas bloqueadas`} icon="wallet"/><StatCard label="Operações registradas" value={overview.operations ?? 0} detail={`${overview.payments ?? 0} pagamentos registrados`} icon="receipt" tone="brown"/><StatCard label="Volume movimentado" value={money(overview.volumeCents || 0)} detail="Volume bruto demonstrativo" icon="chart"/></div>
    <div className="admin-overview-grid"><section className="content-card admin-feature-card"><span className="section-eyebrow">CONTROLES DO SISTEMA</span><h3>Gestão com rastreabilidade.</h3><p>Consulte cadastros, acompanhe o estado das contas e verifique o histórico administrativo.</p><div className="admin-feature-actions"><button className="button button-primary" type="button" onClick={() => onChoose('users')}>Gerenciar usuários <ArrowIcon/></button><button className="button button-secondary" type="button" onClick={() => onChoose('audit')}>Ver auditoria</button></div></section><section className="content-card admin-quick-card"><span className="section-eyebrow">ACESSO RÁPIDO</span><button type="button" onClick={() => onChoose('accounts')}><Icon name="wallet"/> Controle de contas <ArrowIcon/></button><button type="button" onClick={() => onChoose('transactions')}><Icon name="receipt"/> Todas as movimentações <ArrowIcon/></button><button type="button" onClick={() => onChoose('users')}><Icon name="users"/> Cadastro de usuários <ArrowIcon/></button></section></div>
    <div className="notice-banner"><Icon name="alert"/><p>Este painel contém dados de demonstração para fins acadêmicos. Não há liquidação financeira externa nem operação bancária real.</p></div>
  </div>
}

function TransactionTable({ transactions = [], isAdmin = false }) {
  if (!transactions.length) return <div className="empty-state"><span><Icon name="receipt" size={22}/></span><strong>Nenhuma movimentação encontrada.</strong><small>Quando houver operações, elas aparecerão aqui.</small></div>
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>OPERAÇÃO</th>{isAdmin && <th>ORIGEM / DESTINO</th>}<th>DATA</th><th>VALOR</th><th>STATUS</th></tr></thead><tbody>{transactions.map((item) => {
    const incoming = item.direction === 'in' || item.type === 'deposit'
    return <tr key={item.id}><td><span className={`transaction-type-icon ${incoming ? 'incoming' : ''}`}><Icon name={item.type === 'payment' ? 'receipt' : item.type === 'deposit' ? 'plus' : 'send'} size={16}/></span><span className="transaction-description"><strong>{item.description || item.type}</strong><small>{item.reference || `#${item.id}`}</small></span></td>{isAdmin && <td>{item.fromName || 'Banco Rogue'} → {item.toName || 'Beneficiário'}</td>}<td>{dateTime(item.createdAt)}</td><td className={incoming ? 'amount-positive' : 'amount-negative'}>{incoming ? '+' : '−'}{money(item.amountCents)}</td><td><span className="status-pill status-success">{item.status === 'completed' || item.status === 'paid_demo' ? 'Concluído' : item.status}</span></td></tr>
  })}</tbody></table></div>
}

function AccountsView({ accounts, isAdmin, onCreate, onStatus }) {
  return <div className="view-stack"><div className="view-intro-row"><div><p className="section-eyebrow">{isAdmin ? 'CONTROLE OPERACIONAL' : 'SEU RELACIONAMENTO'}</p><h2>{isAdmin ? 'Contas cadastradas' : 'Suas contas Rogue.'}</h2><p>{isAdmin ? 'Consulte e atualize o status das contas do sistema.' : 'Acompanhe seus dados bancários e o saldo de cada conta.'}</p></div>{!isAdmin && <button className="button button-primary" type="button" onClick={onCreate}><Icon name="plus"/> Nova conta</button>}</div>
    {isAdmin ? <div className="content-card"><div className="card-heading"><div><span className="section-eyebrow">REGISTROS</span><h3>Contas do sistema</h3></div><span className="table-count">{accounts.length} contas</span></div><div className="table-wrap"><table className="data-table"><thead><tr><th>CONTA</th><th>TITULAR</th><th>SALDO</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>{accounts.map((account) => <tr key={account.id}><td><strong>{account.accountNumber}</strong><small className="table-subline">Agência {account.branch}</small></td><td>{account.ownerName}<small className="table-subline">{account.ownerEmail}</small></td><td>{money(account.balanceCents)}</td><td><span className={`status-pill ${account.status === 'active' ? 'status-success' : 'status-muted'}`}>{account.status === 'active' ? 'Ativa' : account.status === 'blocked' ? 'Bloqueada' : 'Encerrada'}</span></td><td><select className="compact-select" value={account.status} onChange={(event) => onStatus(account.id, event.target.value)} aria-label={`Status da conta ${account.accountNumber}`}><option value="active">Ativa</option><option value="blocked">Bloqueada</option><option value="closed">Encerrada</option></select></td></tr>)}</tbody></table></div></div>
      : <div className="account-card-grid">{accounts.map((account) => <article className="account-card" key={account.id}><div className="account-card-top"><span className="account-chip"><Icon name="wallet" size={18}/></span><span className={`status-pill ${account.status === 'active' ? 'status-success' : 'status-muted'}`}>{account.status === 'active' ? 'ATIVA' : account.status === 'blocked' ? 'BLOQUEADA' : 'ENCERRADA'}</span></div><span className="section-eyebrow">CONTA DIGITAL</span><strong className="account-balance">{money(account.balanceCents)}</strong><div className="account-divider"/><div className="account-detail-row"><span>AGÊNCIA</span><strong>{account.branch}</strong></div><div className="account-detail-row"><span>NÚMERO DA CONTA</span><strong>{account.accountNumber}</strong></div><div className="account-card-foot">Banco Rogue · Conta de demonstração</div></article>)}</div>}
  </div>
}

function OperationForm({ title, eyebrow, description, buttonLabel, onSubmit, fields, note }) {
  const [values, setValues] = useState(Object.fromEntries(fields.map((field) => [field.name, ''])))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      await onSubmit(values)
      setValues(Object.fromEntries(fields.map((field) => [field.name, ''])))
      setNotice('Operação registrada com sucesso.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }
  return <div className="operation-layout"><section className="operation-intro"><p className="section-eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p><div className="operation-note"><Icon name="shield" size={18}/><span>{note}</span></div></section><form className="content-card operation-form" onSubmit={submit}><span className="section-eyebrow">DADOS DA OPERAÇÃO</span><h3>Preencha os campos</h3>{fields.map((field) => <label key={field.name}>{field.label}{field.type === 'textarea' ? <textarea value={values[field.name]} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} placeholder={field.placeholder} required={field.required !== false} rows="3" /> : <input type={field.type || 'text'} value={values[field.name]} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} placeholder={field.placeholder} min={field.min} step={field.step} required={field.required !== false} />}</label>)}<button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Processando...' : buttonLabel} <ArrowIcon/></button>{notice && <p className={`form-notice ${notice.includes('sucesso') ? 'notice-success' : ''}`} role="status">{notice}</p>}</form></div>
}

function TransferView({ accounts, onSubmit }) {
  const account = accounts.find((item) => item.status === 'active')
  return <div className="view-stack"><div className="operation-context"><span className="section-eyebrow">ENVIE VALORES ENTRE CONTAS ROGUE</span><strong>Transferir com clareza.</strong><span>Seu saldo disponível: {money(account?.balanceCents || 0)}</span></div><OperationForm title="Uma transferência simples." eyebrow="TRANSFERÊNCIAS" description="Informe o número de uma conta Rogue de destino. A operação será validada e registrada no seu extrato." buttonLabel="Confirmar transferência" onSubmit={onSubmit} fields={[{ name: 'accountNumber', label: 'Conta de destino', placeholder: '0001-12345678' }, { name: 'amount', label: 'Valor (R$)', type: 'number', placeholder: '0,00', min: '0.01', step: '0.01' }, { name: 'description', label: 'Descrição', placeholder: 'Ex.: divisão de despesas', required: false }]} note="Transferências disponíveis somente entre contas internas deste ambiente demonstrativo." /></div>
}

function PaymentView({ onSubmit }) {
  return <div className="view-stack"><div className="operation-context"><span className="section-eyebrow">PAGAMENTOS</span><strong>Organize seus compromissos.</strong><span>Registre pagamentos e acompanhe cada débito no extrato.</span></div><OperationForm title="Registrar pagamento." eyebrow="PAGAMENTO DEMONSTRATIVO" description="Informe o beneficiário e o valor. Nesta versão, o valor é debitado da conta e a transação fica registrada internamente." buttonLabel="Pagar agora" onSubmit={onSubmit} fields={[{ name: 'payee', label: 'Beneficiário', placeholder: 'Nome do beneficiário' }, { name: 'description', label: 'Descrição do pagamento', placeholder: 'Ex.: conta de energia' }, { name: 'amount', label: 'Valor (R$)', type: 'number', placeholder: '0,00', min: '0.01', step: '0.01' }]} note="Nenhum boleto ou serviço externo é liquidado. O pagamento é uma simulação financeira dentro do Banco Rogue." /></div>
}

function TransactionsView({ transactions, isAdmin }) {
  return <div className="view-stack"><div className="view-intro-row"><div><p className="section-eyebrow">HISTÓRICO FINANCEIRO</p><h2>{isAdmin ? 'Todas as operações.' : 'Tudo em um só lugar.'}</h2><p>{isAdmin ? 'Consulta das operações registradas por todos os usuários.' : 'Entradas, transferências e pagamentos da sua conta.'}</p></div><span className="table-count">{transactions.length} registros</span></div><section className="content-card"><TransactionTable transactions={transactions} isAdmin={isAdmin}/></section></div>
}

function AssistantView() {
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Olá! Sou o Assistente Rogue. Posso ajudar com dúvidas sobre saldo, extrato, transferências, pagamentos e organização financeira. Como posso ajudar?' }])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(event) {
    event.preventDefault()
    const text = message.trim()
    if (!text || busy) return
    setMessages((current) => [...current, { role: 'user', text }])
    setMessage('')
    setBusy(true)
    try {
      const data = await api('/api/assistant', { method: 'POST', body: JSON.stringify({ message: text }) })
      setMessages((current) => [...current, { role: 'assistant', text: data.answer }])
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', text: error.message }])
    } finally {
      setBusy(false)
    }
  }
  return <div className="assistant-layout"><section className="assistant-intro"><span className="assistant-symbol"><Icon name="bot" size={25}/></span><p className="section-eyebrow">SEU APOIO FINANCEIRO</p><h2>Uma conversa mais clara sobre seu dinheiro.</h2><p>Faça perguntas sobre as funções do Banco Rogue e receba orientações a partir das informações disponíveis.</p><div className="assistant-suggestions"><span>EXPERIMENTE PERGUNTAR</span>{['Como vejo meu saldo?', 'Como faço uma transferência?', 'Como estão minhas despesas?'].map((item) => <button key={item} type="button" onClick={() => setMessage(item)}>{item} <ArrowIcon/></button>)}</div></section><section className="assistant-chat content-card"><div className="chat-heading"><div className="assistant-mini-avatar"><Icon name="bot"/></div><div><strong>Assistente Rogue</strong><span><i/> Disponível · modo demonstrativo</span></div></div><div className="chat-messages">{messages.map((item, index) => <div className={`chat-message ${item.role}`} key={`${item.role}-${index}`}><span>{item.role === 'assistant' ? 'ROGUE' : 'VOCÊ'}</span><p>{item.text}</p></div>)}{busy && <div className="chat-message assistant"><span>ROGUE</span><p>Preparando uma resposta...</p></div>}</div><form className="chat-input-row" onSubmit={send}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Escreva sua mensagem..." maxLength="800"/><button type="submit" disabled={busy || !message.trim()} aria-label="Enviar mensagem"><ArrowIcon/></button></form><p className="assistant-disclaimer">As respostas usam regras locais nesta versão acadêmica. Não substituem orientação financeira profissional.</p></section></div>
}

function InsightsView({ insights }) {
  if (!insights) return <div className="empty-state"><strong>Análise indisponível.</strong></div>
  const max = Math.max(1, ...insights.categories.map((item) => item.amountCents))
  const maxMonth = Math.max(1, ...insights.monthly.map((item) => item.incoming + item.outgoing))
  return <div className="view-stack"><div className="view-intro-row"><div><p className="section-eyebrow">ROGUE INSIGHTS</p><h2>Entenda seus movimentos.</h2><p>Leitura automatizada do histórico financeiro registrado.</p></div><span className="analysis-tag">ANÁLISE AUTOMATIZADA</span></div><div className="stat-grid"><StatCard label="Entradas" value={money(insights.incomingCents)} detail="Histórico disponível" icon="arrow-up" tone="green"/><StatCard label="Saídas" value={money(insights.outgoingCents)} detail="Histórico disponível" icon="arrow-down" tone="brown"/><StatCard label="Resultado líquido" value={money(insights.netCents)} detail="Entradas menos saídas" icon="chart"/></div><div className="insights-grid"><section className="content-card"><div className="card-heading"><div><span className="section-eyebrow">MOVIMENTAÇÃO MENSAL</span><h3>Entradas e saídas</h3></div></div><div className="bar-chart">{insights.monthly.map((month) => <div className="bar-chart-column" key={month.month}><div className="bar-stack"><span className="bar incoming-bar" style={{ height: `${Math.max(2, month.incoming / maxMonth * 100)}%` }} title={`Entradas: ${money(month.incoming)}`}/><span className="bar outgoing-bar" style={{ height: `${Math.max(2, month.outgoing / maxMonth * 100)}%` }} title={`Saídas: ${money(month.outgoing)}`}/></div><small>{month.month}</small></div>)}</div><div className="chart-legend"><span><i className="legend-in"/> Entradas</span><span><i className="legend-out"/> Saídas</span></div></section><section className="content-card"><div className="card-heading"><div><span className="section-eyebrow">COMPOSIÇÃO DAS SAÍDAS</span><h3>Por tipo de operação</h3></div></div>{insights.categories.length ? insights.categories.map((item) => <div className="category-row" key={item.name}><div><span>{item.name}</span><strong>{money(item.amountCents)}</strong></div><div className="category-track"><i style={{ width: `${item.amountCents / max * 100}%` }}/></div></div>) : <div className="empty-inline">Ainda não há saídas registradas.</div>}</section></div><section className="content-card recommendations-card"><div className="card-heading"><div><span className="section-eyebrow">LEITURA DO SEU HISTÓRICO</span><h3>Pontos para observar</h3></div><span className="analysis-tag">REGRAS LOCAIS</span></div>{insights.tips.map((tip, index) => <div className="recommendation-row" key={index}><span>{String(index + 1).padStart(2, '0')}</span><p>{tip}</p></div>)}</section><p className="analysis-disclaimer">A análise é calculada localmente com base nas movimentações do protótipo; não representa aconselhamento financeiro nem utiliza um modelo externo de IA.</p></div>
}

function DemoLabView({ user, notify }) {
  const isAdmin = user.role === 'admin'
  const [state, setState] = useState(null)
  const [insights, setInsights] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [transferForm, setTransferForm] = useState({ fromAccountId: '', toAccountId: '', amount: '', description: 'Transferência de apresentação' })
  const [paymentForm, setPaymentForm] = useState({ accountId: '', payee: 'Serviço demonstrativo', description: 'Pagamento de apresentação', amount: '' })
  const [securityResults, setSecurityResults] = useState({})
  const [assistantInput, setAssistantInput] = useState('Como estão os saldos do laboratório?')
  const [assistantMessages, setAssistantMessages] = useState([{ role: 'assistant', text: 'Olá! Sou o Rogue Lab. Posso explicar os saldos, as transferências, os pagamentos e os testes de segurança deste ambiente isolado.' }])
  const [assistantBusy, setAssistantBusy] = useState(false)

  async function loadLab() {
    try {
      const [stateData, insightData] = await Promise.all([api('/api/demo/state'), api('/api/demo/insights')])
      setState(stateData.state)
      setInsights(insightData.insights)
      setTransferForm((current) => ({ ...current, fromAccountId: current.fromAccountId || String(stateData.state.accounts[0]?.id || ''), toAccountId: current.toAccountId || String(stateData.state.accounts[1]?.id || '') }))
      setPaymentForm((current) => ({ ...current, accountId: current.accountId || String(stateData.state.accounts[0]?.id || '') }))
    } catch (error) {
      setNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    const initial = async () => {
      try {
        await api('/api/demo/events', { method: 'POST', body: JSON.stringify({ eventType: 'balance_viewed' }) })
        if (isAdmin) await api('/api/demo/events', { method: 'POST', body: JSON.stringify({ eventType: 'admin_monitor_viewed' }) })
        if (mounted) await loadLab()
      } catch (error) {
        if (mounted) {
          setNotice(error.message)
          setLoading(false)
        }
      }
    }
    initial()
    const interval = isAdmin ? window.setInterval(() => { if (mounted) loadLab() }, 5000) : null
    return () => {
      mounted = false
      if (interval) window.clearInterval(interval)
    }
  }, [user.id])

  async function markStatementViewed() {
    try {
      await api('/api/demo/events', { method: 'POST', body: JSON.stringify({ eventType: 'statement_viewed' }) })
      await loadLab()
      notify('Extrato do laboratório atualizado.')
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function submitTransfer(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const payload = { ...transferForm, fromAccountId: Number(transferForm.fromAccountId), toAccountId: Number(transferForm.toAccountId) }
      const data = await api('/api/demo/transfers', { method: 'POST', body: JSON.stringify(payload) })
      setNotice(`Transferência concluída. Referência: ${data.transfer.reference}`)
      setTransferForm((current) => ({ ...current, amount: '' }))
      await loadLab()
      notify('Transferência processada no ambiente demonstrativo.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitPayment(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const data = await api('/api/demo/payments', { method: 'POST', body: JSON.stringify({ ...paymentForm, accountId: Number(paymentForm.accountId) }) })
      setNotice(`Pagamento demonstrativo registrado. Referência: ${data.payment.reference}`)
      setPaymentForm((current) => ({ ...current, amount: '' }))
      await loadLab()
      notify('Pagamento demonstrativo registrado.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function runSecurityTest(testId) {
    setSecurityResults((current) => ({ ...current, [testId]: { loading: true } }))
    try {
      if (testId === 'unauthenticated') {
        const response = await fetch('/api/demo/security/admin-check', { credentials: 'omit' })
        const data = await api('/api/demo/security-tests', { method: 'POST', body: JSON.stringify({ testId: 'unauthenticated', observedStatus: response.status }) })
        setSecurityResults((current) => ({ ...current, [testId]: data.result }))
        await loadLab()
        return
      }
      if (testId === 'role_access') {
        let passed = false
        let message = ''
        let observedStatus = 0
        try {
          await api('/api/demo/security/admin-check')
          observedStatus = 200
          passed = isAdmin
          message = isAdmin ? 'Middleware autorizou o perfil administrador.' : 'O teste retornou uma resposta inesperada.'
        } catch (error) {
          observedStatus = error.message.includes('Acesso restrito') ? 403 : 0
          passed = !isAdmin && observedStatus === 403
          message = passed ? 'A rota administrativa bloqueou corretamente o perfil cliente (HTTP 403).' : error.message
        }
        const logData = await api('/api/demo/security-tests', { method: 'POST', body: JSON.stringify({ testId: 'role_access', observedStatus }) }).catch(() => null)
        const verified = Boolean(logData?.result?.passed) && passed
        setSecurityResults((current) => ({ ...current, [testId]: { passed: verified, title: 'Controle de permissões', message: logData?.result?.message || message } }))
        if (passed) await loadLab()
        return
      }
      const data = await api('/api/demo/security-tests', { method: 'POST', body: JSON.stringify({ testId }) })
      setSecurityResults((current) => ({ ...current, [testId]: data.result }))
      await loadLab()
    } catch (error) {
      setSecurityResults((current) => ({ ...current, [testId]: { passed: false, title: 'Falha no teste', message: error.message } }))
    }
  }

  async function sendAssistant(event) {
    event.preventDefault()
    const text = assistantInput.trim()
    if (!text || assistantBusy) return
    setAssistantMessages((current) => [...current, { role: 'user', text }])
    setAssistantInput('')
    setAssistantBusy(true)
    try {
      const data = await api('/api/demo/assistant', { method: 'POST', body: JSON.stringify({ message: text }) })
      setAssistantMessages((current) => [...current, { role: 'assistant', text: data.answer }])
      await loadLab()
    } catch (error) {
      setAssistantMessages((current) => [...current, { role: 'assistant', text: error.message }])
    } finally {
      setAssistantBusy(false)
    }
  }

  async function resetLab() {
    if (!window.confirm('Reiniciar somente o Laboratório Rogue? Cadastros e movimentações regulares serão preservados.')) return
    setBusy(true)
    setNotice('')
    try {
      const data = await api('/api/demo/reset', { method: 'POST', body: JSON.stringify({}) })
      setSecurityResults({})
      setNotice(data.message)
      await api('/api/demo/events', { method: 'POST', body: JSON.stringify({ eventType: 'balance_viewed' }) })
      await api('/api/demo/events', { method: 'POST', body: JSON.stringify({ eventType: 'admin_monitor_viewed' }) })
      await loadLab()
      notify('Laboratório Rogue restaurado aos saldos iniciais.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="loading-panel"><span className="loading-spinner"/>Preparando o Laboratório Rogue...</div>
  if (!state) return <div className="empty-state"><strong>Não foi possível carregar o laboratório.</strong><small>{notice}</small></div>

  const challengeItems = [
    { key: 'balance', label: 'Consultar os saldos', detail: 'Abrir o ambiente demonstrativo.' },
    { key: 'transfer', label: 'Realizar uma transferência', detail: 'Movimentar valores entre as contas Rogue.' },
    { key: 'security', label: 'Executar um teste de segurança', detail: 'Conferir uma validação do servidor.' },
    { key: 'statement', label: 'Consultar o extrato', detail: 'Atualizar o histórico de operações.' },
    { key: 'adminMonitor', label: 'Acompanhar o painel administrativo', detail: 'Visualizar o monitoramento como administrador.' },
  ]
  const completed = challengeItems.filter((item) => state.challenge[item.key]).length
  const totalCategory = Math.max(1, ...(insights?.categories || []).map((item) => item.amountCents))

  return <div className="demo-lab view-stack">
    <section className="demo-lab-hero">
      <div>
        <p className="section-eyebrow">AMBIENTE CONTROLADO · APRESENTAÇÃO</p>
        <h2>Experimente o <span>Banco Rogue.</span></h2>
        <p>Execute operações, teste validações e acompanhe os resultados em um conjunto de contas isolado dos cadastros regulares.</p>
      </div>
      <div className="demo-lab-stamp"><span>ROGUE</span><strong>LAB</strong><small>DADOS FICTÍCIOS<br/>SEM VALOR FINANCEIRO</small></div>
    </section>

    <div className="demo-lab-notice"><Icon name="shield" size={18}/><p><strong>Ambiente separado.</strong> As operações abaixo utilizam tabelas próprias do laboratório. Elas não alteram as contas, usuários ou movimentações normais do Banco Rogue.</p></div>

    <div className="demo-lab-account-grid">
      {state.accounts.map((account, index) => <article className={`demo-lab-account demo-lab-account-${index + 1}`} key={account.id}>
        <div className="demo-lab-account-top"><span>{account.label}</span><span className="status-pill status-success">ATIVA</span></div>
        <strong>{money(account.balanceCents)}</strong>
        <div className="demo-lab-account-bottom"><span>{account.accountNumber}</span><span>AGÊNCIA 0001</span></div>
      </article>)}
    </div>

    <div className="demo-lab-section-heading"><div><span className="section-eyebrow">01 · OPERAÇÕES INTERATIVAS</span><h3>Movimente o ambiente.</h3><p>As alterações são processadas e persistidas no SQLite.</p></div><span className="demo-live-indicator"><i/> {isAdmin ? 'ATUALIZAÇÃO AUTOMÁTICA · 5S' : 'AMBIENTE ATIVO'}</span></div>
    <div className="demo-operation-grid">
      <form className="content-card demo-operation-card" onSubmit={submitTransfer}>
        <div className="demo-card-heading"><span className="demo-icon"><Icon name="send" size={19}/></span><div><span className="section-eyebrow">TRANSFERÊNCIA INTERNA</span><h3>Enviar entre contas.</h3></div></div>
        <label>Conta de origem<select value={transferForm.fromAccountId} onChange={(event) => setTransferForm((current) => ({ ...current, fromAccountId: event.target.value }))} required>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.label} · {money(account.balanceCents)}</option>)}</select></label>
        <label>Conta de destino<select value={transferForm.toAccountId} onChange={(event) => setTransferForm((current) => ({ ...current, toAccountId: event.target.value }))} required>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.label}</option>)}</select></label>
        <label>Valor (R$)<input type="number" min="0.01" max="1000000" step="0.01" value={transferForm.amount} onChange={(event) => setTransferForm((current) => ({ ...current, amount: event.target.value }))} placeholder="Ex.: 250,00" required/></label>
        <label>Descrição<input value={transferForm.description} onChange={(event) => setTransferForm((current) => ({ ...current, description: event.target.value }))} maxLength="120"/></label>
        <button className="button button-primary" type="submit" disabled={busy || !state.accounts.length}>Processar transferência <ArrowIcon/></button>
        <small>Valida saldo, origem, destino e atualiza as duas contas em uma transação atômica.</small>
      </form>
      <form className="content-card demo-operation-card" onSubmit={submitPayment}>
        <div className="demo-card-heading"><span className="demo-icon demo-icon-brown"><Icon name="receipt" size={19}/></span><div><span className="section-eyebrow">PAGAMENTO SIMULADO</span><h3>Registrar um débito.</h3></div></div>
        <label>Conta de origem<select value={paymentForm.accountId} onChange={(event) => setPaymentForm((current) => ({ ...current, accountId: event.target.value }))} required>{state.accounts.map((account) => <option value={account.id} key={account.id}>{account.label} · {money(account.balanceCents)}</option>)}</select></label>
        <label>Beneficiário<input value={paymentForm.payee} onChange={(event) => setPaymentForm((current) => ({ ...current, payee: event.target.value }))} maxLength="90" required/></label>
        <label>Descrição<input value={paymentForm.description} onChange={(event) => setPaymentForm((current) => ({ ...current, description: event.target.value }))} maxLength="120"/></label>
        <label>Valor (R$)<input type="number" min="0.01" max="1000000" step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))} placeholder="Ex.: 89,90" required/></label>
        <button className="button button-secondary" type="submit" disabled={busy || !state.accounts.length}>Registrar pagamento <ArrowIcon/></button>
        <small>Não liquida boletos ou serviços externos. Apenas registra a saída neste laboratório.</small>
      </form>
    </div>
    {notice && <p className={`form-notice ${notice.includes('concluída') || notice.includes('reiniciado') ? 'notice-success' : ''}`} role="status">{notice}</p>}

    <div className="demo-lab-section-heading"><div><span className="section-eyebrow">02 · SEGURANÇA E VALIDAÇÃO</span><h3>Teste as barreiras.</h3><p>Execute cenários controlados e veja como o servidor responde.</p></div></div>
    <div className="demo-security-grid">
      {[
        { id: 'insufficient_funds', title: 'Saldo insuficiente', description: 'Tenta ultrapassar o saldo da conta sem realizar um débito.' },
        { id: 'negative_amount', title: 'Valor inválido', description: 'Verifica a rejeição de valores negativos ou iguais a zero.' },
        { id: 'unknown_destination', title: 'Destino inexistente', description: 'Confere se uma conta fora do laboratório é recusada.' },
        { id: 'unauthenticated', title: 'Sessão ausente', description: 'Envia uma requisição sem cookie de autenticação e espera HTTP 401.' },
        { id: 'role_access', title: 'Controle de permissões', description: 'Verifica o bloqueio da rota administrativa para perfil cliente.' },
      ].map((test) => <article className="content-card demo-security-card" key={test.id}>
        <div className="demo-security-icon"><Icon name="shield"/></div><h4>{test.title}</h4><p>{test.description}</p>
        <button className="text-action" type="button" disabled={securityResults[test.id]?.loading} onClick={() => runSecurityTest(test.id)}>{securityResults[test.id]?.loading ? 'Executando...' : 'Executar teste'} <ArrowIcon/></button>
        {securityResults[test.id] && !securityResults[test.id].loading && <div className={`demo-test-result ${securityResults[test.id].passed ? 'is-passed' : 'is-failed'}`}><strong>{securityResults[test.id].passed ? 'VALIDAÇÃO APROVADA' : 'VALIDAÇÃO NÃO APROVADA'}</strong><span>{securityResults[test.id].message}</span></div>}
      </article>)}
    </div>

    <div className="demo-lab-section-heading"><div><span className="section-eyebrow">03 · INTELIGÊNCIA FINANCEIRA</span><h3>Leia os dados do laboratório.</h3><p>Indicadores e respostas são calculados com base nas operações demonstrativas.</p></div></div>
    <div className="demo-insights-grid">
      <div className="demo-insight-stats">
        <StatCard label="Transferências" value={state.summary.transfers} detail="Entre contas demonstrativas" icon="send" tone="green"/>
        <StatCard label="Pagamentos" value={state.summary.payments} detail="Débitos simulados" icon="receipt" tone="brown"/>
        <StatCard label="Volume de operações" value={money(state.summary.volumeCents)} detail={`${state.summary.operations} operação(ões)`} icon="chart"/>
      </div>
      <section className="content-card demo-category-card"><div className="card-heading"><div><span className="section-eyebrow">COMPOSIÇÃO DAS SAÍDAS</span><h3>Por operação</h3></div></div>{insights?.categories?.length ? insights.categories.map((item) => <div className="category-row" key={item.name}><div><span>{item.name}</span><strong>{money(item.amountCents)}</strong></div><div className="category-track"><i style={{ width: `${Math.max(2, item.amountCents / totalCategory * 100)}%` }}/></div></div>) : <div className="empty-inline">Faça uma transferência ou pagamento para gerar indicadores.</div>}<p className="analysis-disclaimer">Regras locais aplicadas aos dados fictícios; não é aconselhamento financeiro.</p></section>
    </div>
    <section className="content-card demo-assistant-card">
      <div className="demo-card-heading"><span className="demo-icon"><Icon name="bot" size={20}/></span><div><span className="section-eyebrow">ROGUE LAB ASSISTANT</span><h3>Pergunte sobre a demonstração.</h3></div></div>
      <div className="demo-assistant-messages">{assistantMessages.map((message, index) => <div className={`demo-assistant-message ${message.role}`} key={`${message.role}-${index}`}><strong>{message.role === 'assistant' ? 'ROGUE' : 'VOCÊ'}</strong><p>{message.text}</p></div>)}{assistantBusy && <div className="demo-assistant-message assistant"><strong>ROGUE</strong><p>Analisando os dados locais...</p></div>}</div>
      <form className="demo-assistant-form" onSubmit={sendAssistant}><input value={assistantInput} onChange={(event) => setAssistantInput(event.target.value)} placeholder="Pergunte sobre saldo, transferências ou segurança..." maxLength="500"/><button className="button button-primary" type="submit" disabled={assistantBusy || !assistantInput.trim()}>Perguntar <ArrowIcon/></button></form>
      <div className="demo-assistant-suggestions">{['Quanto há nas contas?', 'Quantas transferências foram feitas?', 'Como funciona o teste de segurança?'].map((item) => <button type="button" key={item} onClick={() => setAssistantInput(item)}>{item}</button>)}</div>
      <small className="analysis-disclaimer">Assistente demonstrativo baseado em regras locais, sem integração com serviço externo de IA.</small>
    </section>

    <div className="demo-lab-section-heading"><div><span className="section-eyebrow">04 · EXTRATO E MONITORAMENTO</span><h3>{isAdmin ? 'Acompanhe cada operação.' : 'Consulte o histórico.'}</h3><p>{isAdmin ? 'O painel administrativo atualiza automaticamente a cada cinco segundos.' : 'Operações realizadas neste ambiente isolado.'}</p></div><button className="button button-secondary" type="button" onClick={markStatementViewed}>Atualizar extrato <Icon name="refresh"/></button></div>
    <section className="content-card demo-transactions-card">
      <div className="card-heading"><div><span className="section-eyebrow">EXTRATO DO LABORATÓRIO</span><h3>Movimentações recentes</h3></div><span className="table-count">{state.transactions.length} registros</span></div>
      {state.transactions.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>OPERAÇÃO</th><th>ORIGEM / DESTINO</th><th>RESPONSÁVEL</th><th>DATA</th><th>VALOR</th></tr></thead><tbody>{state.transactions.map((item) => <tr key={item.id}><td><strong>{item.type === 'opening' ? 'Saldo inicial' : item.type === 'transfer' ? 'Transferência' : 'Pagamento'}</strong><small className="table-subline">{item.description} · {item.reference}</small></td><td>{item.fromLabel || 'Banco Rogue'} → {item.toLabel || 'Beneficiário'}</td><td>{item.actorName || 'Sistema'}</td><td>{dateTime(item.createdAt)}</td><td>{money(item.amountCents)}</td></tr>)}</tbody></table></div> : <div className="empty-inline">Nenhuma operação registrada.</div>}
    </section>

    {isAdmin && <section className="content-card demo-events-card"><div className="card-heading"><div><span className="section-eyebrow">MONITORAMENTO DE EVENTOS</span><h3>Atividade recente do laboratório.</h3></div><span className="table-count">{state.events.length} eventos</span></div>{state.events.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>EVENTO</th><th>RESPONSÁVEL</th><th>RESULTADO</th><th>DATA E HORA</th></tr></thead><tbody>{state.events.slice(0, 15).map((event) => <tr key={event.id}><td><strong>{event.eventType}</strong><small className="table-subline">{JSON.stringify(event.details)}</small></td><td>{event.actorName || 'Sistema'}<small className="table-subline">{event.actorEmail || '—'}</small></td><td><span className={`status-pill ${event.success ? 'status-success' : 'status-muted'}`}>{event.success ? 'Registrado' : 'Recusado'}</span></td><td>{dateTime(event.createdAt)}</td></tr>)}</tbody></table></div> : <div className="empty-inline">Ainda não há eventos de monitoramento.</div>}</section>}

    <section className="content-card demo-challenge-card">
      <div className="demo-challenge-copy"><span className="section-eyebrow">05 · ROTEIRO INTERATIVO</span><h3>Desafio Rogue.</h3><p>Conclua as etapas enquanto explora a plataforma. O progresso é calculado a partir dos eventos registrados no laboratório.</p><div className="demo-challenge-progress"><span style={{ width: `${completed / challengeItems.length * 100}%` }}/></div><strong>{completed} de {challengeItems.length} etapas concluídas</strong></div>
      <div className="demo-challenge-list">{challengeItems.map((item, index) => <div className={`demo-challenge-item ${state.challenge[item.key] ? 'is-complete' : ''}`} key={item.key}><span>{state.challenge[item.key] ? <Icon name="check" size={16}/> : String(index + 1).padStart(2, '0')}</span><div><strong>{item.label}</strong><small>{item.detail}</small></div></div>)}</div>
    </section>

    {isAdmin && <section className="demo-reset-card"><div><span className="section-eyebrow">CONTROLE DO AMBIENTE</span><h3>Preparar uma nova apresentação.</h3><p>Restaura as duas contas fictícias e limpa apenas transações e eventos do Laboratório Rogue. Usuários, contas e movimentações regulares não são alterados.</p></div><button className="button button-secondary" type="button" onClick={resetLab} disabled={busy}><Icon name="refresh"/> Reiniciar laboratório</button></section>}
    <p className="demo-lab-disclaimer">Laboratório acadêmico isolado. Valores fictícios, sem liquidação financeira real. O reinício é restrito ao administrador e atua exclusivamente nas tabelas demo_accounts, demo_transactions e demo_events.</p>
  </div>
}


function SavingsView({ onRefresh, notify }) {
  const [data, setData] = useState(null)
  const [selectedPotId, setSelectedPotId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('deposit')
  const [newPotName, setNewPotName] = useState('')
  const [target, setTarget] = useState('')
  const [days, setDays] = useState('365')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const result = await api('/api/savings')
    setData(result.savings)
    setSelectedPotId((current) => current || String(result.savings.pots[0]?.id || ''))
    setAccountId((current) => current || String(result.savings.accounts.find((item) => item.status === 'active')?.id || ''))
  }

  useEffect(() => { load().catch((error) => setNotice(error.message)) }, [])

  const selectedPot = data?.pots.find((item) => String(item.id) === String(selectedPotId))
  const rate = data?.simulationRateAnnual || 0.1
  const projected = selectedPot ? Math.round(selectedPot.balanceCents * Math.pow(1 + rate, Number(days) / 365)) : 0
  const gain = Math.max(0, projected - Number(selectedPot?.balanceCents || 0))
  const progress = selectedPot?.targetCents > 0 ? Math.min(100, selectedPot.balanceCents / selectedPot.targetCents * 100) : 0

  async function createPot(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      await api('/api/savings/pots', { method: 'POST', body: JSON.stringify({ name: newPotName, target }) })
      setNewPotName('')
      setTarget('')
      await load()
      notify('Novo cofrinho criado.')
    } catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }

  async function moveMoney(event) {
    event.preventDefault()
    if (!selectedPot) return
    setBusy(true)
    setNotice('')
    try {
      const action = mode === 'deposit' ? 'deposit' : 'withdraw'
      await api(`/api/savings/pots/${selectedPot.id}/${action}`, { method: 'POST', body: JSON.stringify({ accountId: Number(accountId), amount }) })
      setAmount('')
      await load()
      await onRefresh()
      setNotice(mode === 'deposit' ? 'Valor guardado no cofrinho com sucesso.' : 'Valor resgatado para sua conta com sucesso.')
      notify(mode === 'deposit' ? 'Depósito no cofrinho concluído.' : 'Resgate concluído.')
    } catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }

  if (!data) return <div className="loading-panel"><span className="loading-spinner"/>Carregando seus objetivos...</div>

  return <div className="view-stack product-view">
    <div className="view-intro-row"><div><p className="section-eyebrow">RESERVA E ORGANIZAÇÃO</p><h2>Guarde hoje. Planeje amanhã.</h2><p>Separe parte do saldo em objetivos e acompanhe uma projeção didática vinculada ao CDI.</p></div><span className="analysis-tag">{data.plan.name.toUpperCase()}</span></div>
    <section className="savings-hero">
      <div><span className="section-eyebrow">TOTAL GUARDADO</span><strong>{money(data.totalSavedCents)}</strong><p>Saldo reservado nos seus cofrinhos.</p><div className="savings-rate-pill"><Icon name="chart" size={16}/> {data.cdiLabel}</div></div>
      <div className="savings-hero-mark"><Icon name="piggy" size={48}/><span>ROGUE RESERVE</span></div>
    </section>
    <div className="savings-grid">
      <section className="content-card savings-pot-panel">
        <div className="card-heading"><div><span className="section-eyebrow">SEUS OBJETIVOS</span><h3>Meus cofrinhos</h3></div><span className="table-count">{data.pots.length}/{data.maxPots}</span></div>
        <div className="savings-pot-list">{data.pots.map((pot) => <button type="button" className={`savings-pot-item ${String(pot.id) === String(selectedPotId) ? 'is-selected' : ''}`} key={pot.id} onClick={() => setSelectedPotId(String(pot.id))}><span className="savings-pot-icon"><Icon name="piggy"/></span><span className="savings-pot-copy"><strong>{pot.name}</strong><small>{pot.targetCents > 0 ? `Meta: ${money(pot.targetCents)}` : 'Objetivo livre'}</small></span><strong>{money(pot.balanceCents)}</strong></button>)}</div>
        <form className="savings-create-form" onSubmit={createPot}><label>Novo objetivo<input value={newPotName} onChange={(event) => setNewPotName(event.target.value)} placeholder="Ex.: Viagem, reserva..." minLength="3" maxLength="48" required/></label><label>Meta (R$)<input type="number" min="0" step="0.01" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Opcional"/></label><button className="button button-secondary" type="submit" disabled={busy || data.pots.length >= data.maxPots}><Icon name="plus"/> Criar cofrinho</button></form><p className="savings-cap-note">Seu plano {data.plan.name} permite até {data.maxPots} cofrinho(s). <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('rogue:navigate', { detail: '/app?view=plans' }))}>Conheça os planos</button>.</p>
      </section>
      <section className="content-card savings-operation-panel">
        <div className="card-heading"><div><span className="section-eyebrow">MOVIMENTE SUA RESERVA</span><h3>{selectedPot?.name || 'Selecione um cofrinho'}</h3></div></div>
        <strong className="savings-selected-balance">{money(selectedPot?.balanceCents || 0)}</strong>
        {selectedPot?.targetCents > 0 && <div className="savings-progress"><span style={{ width: `${progress}%` }}/></div>}
        <div className="savings-mode-switch"><button type="button" className={mode === 'deposit' ? 'active' : ''} onClick={() => setMode('deposit')}>Guardar</button><button type="button" className={mode === 'withdrawal' ? 'active' : ''} onClick={() => setMode('withdrawal')}>Resgatar</button></div>
        <form className="savings-action-form" onSubmit={moveMoney}>
          <label>Conta de origem/destino<select value={accountId} onChange={(event) => setAccountId(event.target.value)} required>{data.accounts.map((account) => <option key={account.id} value={account.id}>{account.accountNumber} · {money(account.balanceCents)}</option>)}</select></label>
          <label>Valor (R$)<input type="number" min="0.01" max="1000000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" required/></label>
          <button className="button button-primary" type="submit" disabled={busy || !selectedPot || !accountId}>{busy ? 'Processando...' : mode === 'deposit' ? 'Guardar dinheiro' : 'Resgatar para conta'} <ArrowIcon/></button>
        </form>
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </section>
    </div>
    <section className="content-card cdi-simulator-card"><div className="card-heading"><div><span className="section-eyebrow">SIMULADOR CDI</span><h3>Veja uma projeção para sua reserva.</h3></div><span className="analysis-tag">CÁLCULO ILUSTRATIVO</span></div><div className="cdi-simulator-grid"><div><label>Período<select value={days} onChange={(event) => setDays(event.target.value)}><option value="30">30 dias</option><option value="90">90 dias</option><option value="180">180 dias</option><option value="365">1 ano</option></select></label><p>Projeção sobre o saldo do cofrinho selecionado.</p></div><div><span>Saldo atual</span><strong>{money(selectedPot?.balanceCents || 0)}</strong></div><div><span>Ganho hipotético</span><strong className="amount-positive">+{money(gain)}</strong></div><div><span>Saldo projetado</span><strong>{money(projected)}</strong></div></div><p className="analysis-disclaimer">Para fins didáticos, a estimativa usa uma taxa fictícia de 10% ao ano, com capitalização composta. Não representa a taxa CDI vigente, rentabilidade contratada, tributação ou promessa de rendimento. O valor projetado não é creditado no cofrinho.</p></section>
    <section className="content-card"><div className="card-heading"><div><span className="section-eyebrow">HISTÓRICO DA RESERVA</span><h3>Entradas e resgates</h3></div><span className="table-count">{data.transactions.length} registros</span></div>{data.transactions.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>COFRINHO</th><th>OPERAÇÃO</th><th>DATA</th><th>VALOR</th></tr></thead><tbody>{data.transactions.map((item) => <tr key={item.id}><td><strong>{item.potName}</strong><small className="table-subline">Conta {item.accountNumber}</small></td><td>{item.type === 'deposit' ? 'Depósito' : 'Resgate'}</td><td>{dateTime(item.createdAt)}</td><td className={item.type === 'deposit' ? 'amount-positive' : 'amount-negative'}>{item.type === 'deposit' ? '+' : '−'}{money(item.amountCents)}</td></tr>)}</tbody></table></div> : <div className="empty-inline">Ainda não há movimentações no cofrinho.</div>}</section>
  </div>
}

function ShoppingView({ notify }) {
  const [data, setData] = useState(null)
  const [notice, setNotice] = useState('')
  const [busyOffer, setBusyOffer] = useState('')
  const [category, setCategory] = useState('Todas')
  async function load() { const result = await api('/api/shopping/offers'); setData(result) }
  useEffect(() => { load().catch((error) => setNotice(error.message)) }, [])
  async function redeem(offerId) {
    setBusyOffer(offerId)
    setNotice('')
    try {
      const result = await api('/api/shopping/redeem', { method: 'POST', body: JSON.stringify({ offerId }) })
      setNotice(result.message || `Cupom ativado: ${result.redemption.couponCode}`)
      await load()
      notify('Oferta demonstrativa atualizada.')
    } catch (error) { setNotice(error.message) } finally { setBusyOffer('') }
  }
  if (!data) return <div className="loading-panel"><span className="loading-spinner"/>Carregando ofertas...</div>
  const categories = ['Todas', ...new Set(data.offers.map((offer) => offer.category))]
  const visible = category === 'Todas' ? data.offers : data.offers.filter((offer) => offer.category === category)
  return <div className="view-stack product-view">
    <div className="view-intro-row"><div><p className="section-eyebrow">VANTAGENS ROGUE</p><h2>Um pouco mais para aproveitar.</h2><p>Explore ofertas ilustrativas de entretenimento, compras e bem-estar.</p></div><span className="analysis-tag">{data.currentPlan.name.toUpperCase()}</span></div>
    <div className="shopping-feature"><div><span className="section-eyebrow">ROGUE SHOPPING</span><h3>Benefícios que acompanham seu ritmo.</h3><p>Ative cupons demonstrativos e veja como os benefícios podem ser organizados por plano.</p></div><div className="shopping-feature-mark"><Icon name="sparkles" size={42}/><strong>ROGUE<br/>PICKS</strong></div></div>
    <div className="shopping-filter-row">{categories.map((item) => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="shopping-offer-grid">{visible.map((offer) => <article className={`shopping-offer-card ${offer.unlocked ? '' : 'is-locked'}`} key={offer.id}><div className={`shopping-offer-art shopping-offer-art-${offer.id}`}><span>{offer.category}</span><strong>{offer.partner}</strong><Icon name="sparkles" size={28}/></div><div className="shopping-offer-body"><div className="shopping-offer-top"><span>{offer.partner}</span><strong>{offer.discount}</strong></div><h3>{offer.title}</h3><p>{offer.description}</p>{offer.redeemed ? <div className="coupon-result"><span>CUPOM ATIVADO</span><strong>{offer.redemption.couponCode}</strong><button type="button" onClick={() => { navigator.clipboard?.writeText(offer.redemption.couponCode).then(() => notify('Código do cupom copiado.')).catch(() => setNotice('Não foi possível copiar o cupom neste navegador.')) }}>Copiar código</button></div> : <button className="button button-primary" type="button" disabled={!offer.unlocked || busyOffer === offer.id} onClick={() => redeem(offer.id)}>{!offer.unlocked ? `Disponível no ${offer.requiredPlan === 'black' ? 'Black' : 'Pulse'}` : busyOffer === offer.id ? 'Ativando...' : 'Ativar oferta'} <ArrowIcon/></button>}</div></article>)}</div>
    {notice && <p className="form-notice" role="status">{notice}</p>}
    <p className="analysis-disclaimer">{data.notice} Os nomes das marcas, descontos e cupons são fictícios, sem vínculo comercial real, sem compra e sem cobrança externa.</p>
  </div>
}

function PlansView({ notify }) {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  async function load() { const result = await api('/api/plans'); setData(result) }
  useEffect(() => { load().catch((error) => setNotice(error.message)) }, [])
  async function selectPlan(planId) {
    setBusy(planId)
    setNotice('')
    try {
      const result = await api('/api/plans/select', { method: 'POST', body: JSON.stringify({ planId }) })
      setData((current) => ({ ...current, currentPlan: result.currentPlan }))
      setNotice(result.message)
      notify(`Plano ${result.currentPlan.name} ativado em modo demonstrativo.`)
    } catch (error) { setNotice(error.message) } finally { setBusy('') }
  }
  if (!data) return <div className="loading-panel"><span className="loading-spinner"/>Carregando planos...</div>
  return <div className="view-stack product-view">
    <div className="view-intro-row"><div><p className="section-eyebrow">MEMBRESIA ROGUE</p><h2>Mais recursos. Mais possibilidades.</h2><p>Escolha a experiência que combina com seus objetivos.</p></div><span className="analysis-tag">PLANO ATUAL · {data.currentPlan.name.toUpperCase()}</span></div>
    <div className="plans-dashboard-grid">{data.plans.map((plan, index) => <article className={`dashboard-plan-card ${plan.id === data.currentPlan.id ? 'is-current' : ''} ${plan.id === 'pulse' ? 'is-featured' : ''}`} key={plan.id}><div className="dashboard-plan-top"><span>{plan.label}</span>{plan.id === data.currentPlan.id && <span className="plan-current-badge">SEU PLANO</span>}</div><h3>{plan.name}</h3><p>{plan.description}</p><div className="dashboard-plan-price">{plan.priceCents === 0 ? 'Gratuito' : money(plan.priceCents)}<small>{plan.priceCents ? '/ mês · valor demonstrativo' : 'para sempre'}</small></div><ul>{plan.features.map((feature) => <li key={feature}><Icon name="check" size={15}/>{feature}</li>)}</ul><button className={plan.id === 'pulse' ? 'button button-primary' : 'button button-secondary'} type="button" disabled={busy === plan.id || plan.id === data.currentPlan.id} onClick={() => selectPlan(plan.id)}>{plan.id === data.currentPlan.id ? 'Plano selecionado' : busy === plan.id ? 'Atualizando...' : 'Selecionar plano'} <ArrowIcon/></button></article>)}</div>
    {notice && <p className="form-notice" role="status">{notice}</p>}
    <p className="analysis-disclaimer">A seleção de plano é uma simulação acadêmica. Nenhuma assinatura real é contratada e não há cobrança, pagamento ou benefício comercial efetivo.</p>
  </div>
}

function CardView({ user, accounts }) {
  const [selectedId, setSelectedId] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  const [planId, setPlanId] = useState('essencial')
  useEffect(() => { if (!selectedId && accounts[0]) setSelectedId(String(accounts[0].id)) }, [accounts, selectedId])
  useEffect(() => { api('/api/plans').then((result) => setPlanId(result.currentPlan.id)).catch(() => {}) }, [])
  const account = accounts.find((item) => String(item.id) === String(selectedId)) || accounts[0]
  const digits = String(account?.accountNumber || '').replace(/\D/g, '')
  const lastFour = digits.slice(-4).padStart(4, '0')
  return <div className="view-stack product-view">
    <div className="view-intro-row"><div><p className="section-eyebrow">ROGUE VIRTUAL</p><h2>Seu cartão, do seu jeito.</h2><p>Uma visualização demonstrativa vinculada aos dados do seu perfil e da sua conta.</p></div><span className="status-pill status-success">PERFIL SINCRONIZADO</span></div>
    <div className="card-product-layout">
      <div className="rogue-card-stage"><article className={`rogue-bank-card rogue-card-${planId} ${showDetails ? 'show-details' : ''}`}><div className="rogue-card-face rogue-card-front"><div className="rogue-card-top"><span className="rogue-card-brand">ROGUE<span> / BANK</span></span><span className="rogue-card-type">VIRTUAL</span></div><div className="rogue-card-chip"><i/><i/><i/><i/></div><div className="rogue-card-number">•••• &nbsp;•••• &nbsp;•••• &nbsp;{lastFour}</div><div className="rogue-card-bottom"><div><small>TITULAR</small><strong>{user.name.toUpperCase()}</strong></div><div><small>VALIDADE DEMO</small><strong>12/29</strong></div></div><div className="rogue-card-orb rogue-card-orb-one"/><div className="rogue-card-orb rogue-card-orb-two"/></div><div className="rogue-card-face rogue-card-back"><span>ROGUE · AMBIENTE ACADÊMICO</span><div className="rogue-card-stripe"/><div className="rogue-card-back-info"><span>AGÊNCIA <strong>{account?.branch || '0001'}</strong></span><span>CONTA <strong>{account?.accountNumber || '—'}</strong></span></div><small>CARTÃO ILUSTRATIVO · NÃO HABILITADO PARA PAGAMENTOS</small></div></article><button className="card-flip-button" type="button" onClick={() => setShowDetails((current) => !current)}><Icon name="refresh" size={16}/>{showDetails ? 'Ver frente do cartão' : 'Ver dados da conta'}</button></div>
      <section className="content-card card-details-panel"><span className="section-eyebrow">DADOS DO CARTÃO</span><h3>{user.name}</h3><p>O nome exibido no cartão acompanha automaticamente o nome salvo em “Meu perfil”.</p><label>Conta vinculada<select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{accounts.map((item) => <option key={item.id} value={item.id}>{item.accountNumber} · Agência {item.branch}</option>)}</select></label><div className="card-detail-row"><span>TITULAR</span><strong>{user.name.toUpperCase()}</strong></div><div className="card-detail-row"><span>AGÊNCIA</span><strong>{account?.branch || '—'}</strong></div><div className="card-detail-row"><span>CONTA</span><strong>{account?.accountNumber || '—'}</strong></div><div className="card-detail-row"><span>FINAL DO CARTÃO DEMONSTRATIVO</span><strong>{lastFour}</strong></div><p className="analysis-disclaimer">Este cartão é uma representação visual do projeto. Não possui número PAN, CVV, validade operacional ou capacidade de pagamento.</p></section>
    </div>
  </div>
}

function ProfileView({ user, onSaved }) {
  const [name, setName] = useState(user.name)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const data = await api('/api/profile', { method: 'PATCH', body: JSON.stringify({ name }) })
      setNotice('Perfil atualizado com sucesso.')
      onSaved(data.user)
    } catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }
  return <div className="profile-layout"><section className="profile-summary"><div className="profile-avatar">{user.name.slice(0, 1).toUpperCase()}</div><p className="section-eyebrow">SEU PERFIL</p><h2>{user.name}</h2><span>{user.role === 'admin' ? 'Administrador' : 'Cliente Rogue'}</span><div className="profile-summary-detail"><span>E-MAIL</span><strong>{user.email}</strong></div><div className="profile-summary-detail"><span>PERFIL</span><strong>{user.role === 'admin' ? 'Administrador' : 'Cliente'}</strong></div></section><form className="content-card profile-form" onSubmit={save}><span className="section-eyebrow">INFORMAÇÕES PESSOAIS</span><h3>Dados da conta</h3><label>Nome completo<input value={name} onChange={(event) => setName(event.target.value)} minLength="3" required /></label><label>E-mail<input value={user.email} disabled /></label><label>Tipo de acesso<input value={user.role === 'admin' ? 'Administrador' : 'Cliente'} disabled /></label><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Salvando...' : 'Salvar alterações'} <ArrowIcon/></button>{notice && <p className="form-notice" role="status">{notice}</p>}</form></div>
}

function UsersView({ users, onRefresh, onStatus }) {
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'client' })
  const [editForm, setEditForm] = useState({ name: '', role: 'client' })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function create(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      await api('/api/admin/users', { method: 'POST', body: JSON.stringify(form) })
      setForm({ name: '', email: '', password: '', role: 'client' })
      setShowCreate(false)
      await onRefresh()
      setNotice('Usuário criado com sucesso.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  function startEdit(item) {
    setEditing(item.id)
    setEditForm({ name: item.name, role: item.role })
    setNotice('')
  }

  async function saveEdit(event) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      await api(`/api/admin/users/${editing}`, { method: 'PATCH', body: JSON.stringify(editForm) })
      setEditing(null)
      await onRefresh()
      setNotice('Dados do usuário atualizados.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="view-stack">
    <div className="view-intro-row">
      <div><p className="section-eyebrow">RF02 · GERENCIAMENTO DE USUÁRIOS</p><h2>Quem acessa o Rogue.</h2><p>Consulte, cadastre, altere e controle os perfis registrados.</p></div>
      <button className="button button-primary" type="button" onClick={() => { setShowCreate((value) => !value); setEditing(null) }}><Icon name="plus"/> Novo usuário</button>
    </div>
    {showCreate && <form className="content-card create-user-form" onSubmit={create}>
      <div className="card-heading"><div><span className="section-eyebrow">NOVO CADASTRO</span><h3>Adicionar usuário</h3></div></div>
      <div className="form-grid">
        <label>Nome completo<input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required minLength="3"/></label>
        <label>E-mail<input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required/></label>
        <label>Senha inicial<input type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} minLength="10" required/></label>
        <label>Perfil<select value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}><option value="client">Cliente</option><option value="admin">Administrador</option></select></label>
      </div>
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Criando...' : 'Cadastrar usuário'} <ArrowIcon/></button>
    </form>}
    {editing != null && <form className="content-card create-user-form" onSubmit={saveEdit}>
      <div className="card-heading"><div><span className="section-eyebrow">EDITAR CADASTRO</span><h3>Atualizar usuário</h3></div><button type="button" className="text-action" onClick={() => setEditing(null)}>Cancelar</button></div>
      <div className="form-grid">
        <label>Nome completo<input value={editForm.name} onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))} minLength="3" required/></label>
        <label>Perfil<select value={editForm.role} onChange={(event) => setEditForm((current) => ({ ...current, role: event.target.value }))}><option value="client">Cliente</option><option value="admin">Administrador</option></select></label>
      </div>
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Salvando...' : 'Salvar alterações'} <ArrowIcon/></button>
    </form>}
    {notice && <p className={`form-notice ${notice.includes('sucesso') || notice.includes('atualizados') ? 'notice-success' : ''}`} role="status">{notice}</p>}
    <section className="content-card">
      <div className="card-heading"><div><span className="section-eyebrow">BASE DE USUÁRIOS</span><h3>Usuários cadastrados</h3></div><span className="table-count">{users.length} perfis</span></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>USUÁRIO</th><th>PERFIL</th><th>CONTAS</th><th>SALDO TOTAL</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>{users.map((item) => <tr key={item.id}>
        <td><strong>{item.name}</strong><small className="table-subline">{item.email}</small></td>
        <td>{item.role === 'admin' ? 'Administrador' : 'Cliente'}</td>
        <td>{item.accountsCount}</td>
        <td>{money(item.balanceCents)}</td>
        <td><span className={`status-pill ${item.active ? 'status-success' : 'status-muted'}`}>{item.active ? 'Ativo' : 'Inativo'}</span></td>
        <td><div className="table-actions"><button type="button" className="table-action" onClick={() => startEdit(item)}>Editar</button><button type="button" className="table-action" onClick={() => onStatus(item.id, !item.active)}>{item.active ? 'Desativar' : 'Reativar'}</button></div></td>
      </tr>)}</tbody></table></div>
    </section>
  </div>
}

function AuditView({ logs }) {
  return <div className="view-stack"><div className="view-intro-row"><div><p className="section-eyebrow">RF10 · RASTREABILIDADE</p><h2>Cada ação deixa registro.</h2><p>Histórico de eventos de segurança e operação.</p></div><span className="table-count">{logs.length} eventos</span></div><section className="content-card"><div className="table-wrap"><table className="data-table"><thead><tr><th>EVENTO</th><th>RESPONSÁVEL</th><th>ENTIDADE</th><th>DATA E HORA</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id}><td><strong>{log.action}</strong><small className="table-subline">{JSON.stringify(log.details)}</small></td><td>{log.actorName || 'Sistema'}<small className="table-subline">{log.actorEmail || '—'}</small></td><td>{log.entityType} {log.entityId ? `#${log.entityId}` : ''}</td><td>{dateTime(log.createdAt)}</td></tr>)}</tbody></table></div></section></div>
}

export default function App() {
  const [route, setRoute] = useState(window.location.pathname.replace(/\/$/, '') || '/')
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  function navigate(path) {
    const target = new URL(path, window.location.origin)
    window.history.pushState({}, '', `${target.pathname}${target.search}${target.hash}`)
    setRoute(target.pathname.replace(/\/$/, '') || '/')
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const handlePopState = () => setRoute(window.location.pathname.replace(/\/$/, '') || '/')
    const handleNavigate = (event) => navigate(event.detail)
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('rogue:navigate', handleNavigate)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('rogue:navigate', handleNavigate)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    api('/api/auth/me').then((data) => mounted && setUser(data.user)).catch(() => mounted && setUser(null)).finally(() => mounted && setAuthLoading(false))
    return () => { mounted = false }
  }, [])

  function authenticated(nextUser, nextView = 'overview') {
    setUser(nextUser)
    navigate(nextView === 'lab' ? '/app?view=lab' : '/app')
  }

  function loggedOut() {
    setUser(null)
    navigate('/')
  }

  if (authLoading) return <div className="boot-screen"><span className="loading-spinner"/><span>BANCO ROGUE</span></div>
  if (route === '/' || route === '/inicio' || route === '/home') return <HomePage />
  if (route === '/login' || route === '/cadastro') return <AuthPage key={route} mode={route.slice(1)} onAuthenticated={(nextUser) => authenticated(nextUser, new URLSearchParams(window.location.search).get('next'))} />
  if (route === '/app' || route === '/dashboard') {
    if (!user) return <AuthPage mode="login" onAuthenticated={authenticated} />
    return <DashboardPage user={user} onLogout={loggedOut} onUserUpdated={setUser} />
  }
  return <HomePage />
}
