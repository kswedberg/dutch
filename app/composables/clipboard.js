export const useClipboard = (selector = '[data-clipboard]') => {
  const checkSupport = () => {
    let supports = navigator.clipboard && navigator.clipboard.writeText && 'writeText';

    if (!supports) {
      supports = document.execCommand && 'execCommand';
    }

    return supports;
  };

  const actions = {
    writeText: (url) => {
      navigator.clipboard.writeText(url);
    },
    execCommand: (url) => {
      const el = document.createElement('input');

      el.value = url;

      document.body.appendChild(el);

      el.select();
      el.setSelectionRange(0, el.value.length);


      document.execCommand('copy');

      el.value = null;

      document.body.removeChild(el);
    },
    announce(tooltip, support) {
      if (!tooltip) {
        return;
      }
      const originalText = tooltip.innerText;
      const newText = support ? 'Link copied!' : 'Browser error: Link NOT copied';

      tooltip.innerText = newText;
      tooltip.classList.remove('hidden-tip');

      console.log('text:', tooltip.innerText);
      setTimeout(() => {
        tooltip.innerText = originalText;
        tooltip.classList.add('hidden-tip');
      }, 4000);
    },
  };

  const onButtonClick = (event) => {
    const support = checkSupport();
    const btn = event.target.closest && event.target.closest(selector);

    if (!btn) {
      return;
    }
    const url = btn.getAttribute('data-clipboard');
    const ttid = btn.getAttribute('aria-describedby') || 'zzzno';
    const tooltip = document.getElementById(ttid);

    if (support) {
      actions[support](url);
    }

    actions.announce(tooltip, support);
  };

  onMounted(() => {
    document.body.addEventListener('click', onButtonClick, false);
  });
  onBeforeUnmount(() => {
    document.body.removeEventListener('click', onButtonClick, false);
  });
};
