/* Klinova Hub — Rastreamento Google Ads + Meta Pixel, Propagação de UTMs e Formulário de Migração */
(function () {
  function buildKlinovaAppUrl(baseHref) {
    var fallback = baseHref || 'https://klinova.breragroup.com.br';
    try {
      var url = new URL(fallback, window.location.origin);
      var params = new URLSearchParams(window.location.search);
      params.forEach(function (val, key) {
        if (!url.searchParams.has(key)) {
          url.searchParams.set(key, val);
        }
      });
      return url.toString();
    } catch (e) {
      return fallback;
    }
  }

  window.buildKlinovaAppUrl = buildKlinovaAppUrl;

  window.trackKlinovaEvent = function (eventName, payload) {
    try {
      if (typeof window.fbq === 'function') {
        window.fbq('trackCustom', eventName, payload || {});
        if (eventName.indexOf('StartTrial') === 0) {
          window.fbq('track', 'InitiateCheckout', payload || {});
        }
        if (eventName === 'LeadFormSubmitted') {
          window.fbq('track', 'Lead', payload || {});
        }
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, Object.assign({ transport_type: 'beacon' }, payload || {}));
      }
    } catch (e) {}
  };

  /* Propagação automática de UTMs para formulários e links do app */
  var params = new URLSearchParams(window.location.search);
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (key) {
    var val = params.get(key);
    var input = document.getElementById(key);
    if (val && input) input.value = val;
  });

  if (window.location.search) {
    document.querySelectorAll('a.app-direct-link, a[href^="https://klinova.breragroup.com.br"]').forEach(function (link) {
      var base = link.getAttribute('href') || 'https://klinova.breragroup.com.br';
      link.setAttribute('href', buildKlinovaAppUrl(base));
    });
  }

  /* Máscara de WhatsApp */
  var whatsappInput = document.getElementById('whatsapp');
  if (whatsappInput) {
    whatsappInput.addEventListener('input', function (e) {
      var x = e.target.value.replace(/\D/g, '').match(/(\d{0,2})(\d{0,5})(\d{0,4})/);
      e.target.value = !x[2] ? x[1] : '(' + x[1] + ') ' + x[2] + (x[3] ? '-' + x[3] : '');
    });
  }

  /* Envio do formulário de migração (Web3Forms + Webhook Make) */
  var klinovaForm = document.getElementById('klinovaForm');
  var formFeedback = document.getElementById('formFeedback');
  var klinovaSubmitBtn = document.getElementById('klinovaSubmitBtn');

  if (klinovaForm && formFeedback && klinovaSubmitBtn) {
    var MAKE_WEBHOOK_URL = 'https://hook.us2.make.com/2n9wg3t53uxsu555k5lvu31yarjt9ter';

    klinovaForm.addEventListener('submit', function () {
      var fd = new FormData(klinovaForm);
      var rawWpp = (fd.get('whatsapp') || '').toString();
      var digits = rawWpp.replace(/\D/g, '');
      var wpp55 = digits.startsWith('55') ? digits : '55' + digits;
      var payload = {
        origem: fd.get('origem_pagina') || 'hub_migracao_klinova',
        data_cadastro: new Date().toISOString(),
        nome: (fd.get('nome') || '').toString().trim(),
        email: (fd.get('email') || '').toString().trim(),
        whatsapp_original: rawWpp,
        whatsapp_55: wpp55,
        crp: (fd.get('crp') || 'Não informado').toString().trim(),
        pacientes_ativos: (fd.get('pacientes_ativos') || '').toString(),
        plano_interesse: (fd.get('plano_interesse') || '').toString(),
        ferramenta_atual: (fd.get('ferramenta_atual') || '').toString().trim(),
        maior_dor: (fd.get('maior_dor') || 'Nenhuma observação').toString().trim(),
        utm_source: (fd.get('utm_source') || '').toString(),
        utm_medium: (fd.get('utm_medium') || '').toString(),
        utm_campaign: (fd.get('utm_campaign') || '').toString()
      };
      fetch(MAKE_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(function () {});
    }, true);

    klinovaForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var originalText = klinovaSubmitBtn.textContent;
      klinovaSubmitBtn.disabled = true;
      klinovaSubmitBtn.textContent = 'Enviando seus dados...';
      formFeedback.style.display = 'none';

      var formData = new FormData(klinovaForm);
      try {
        var response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          body: formData,
          headers: { 'Accept': 'application/json' }
        });
        var data = await response.json();
        if (response.status === 200 && data.success) {
          window.trackKlinovaEvent('LeadFormSubmitted', {
            plan: formData.get('plano_interesse') || ''
          });
          formFeedback.style.display = 'block';
          formFeedback.innerHTML =
            '<strong>Recebemos seus dados com sucesso!</strong> Nossa equipe entrará em contato pelo WhatsApp.<br>' +
            '<a class="app-direct-link" href="' + buildKlinovaAppUrl('https://klinova.breragroup.com.br/?cadastro=1') + '" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;font-weight:700;text-decoration:underline;color:var(--vk);">Criar minha conta gratuita de 7 dias agora →</a>';
          klinovaForm.reset();
        } else {
          formFeedback.style.display = 'block';
          formFeedback.textContent = data.message || 'Não foi possível enviar agora. Tente novamente em instantes.';
        }
      } catch (err) {
        formFeedback.style.display = 'block';
        formFeedback.textContent = 'Erro de conexão. Verifique sua internet e tente novamente.';
      } finally {
        klinovaSubmitBtn.disabled = false;
        klinovaSubmitBtn.textContent = originalText;
      }
    });
  }
})();
