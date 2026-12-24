(async () => {
  const fail = () => location.replace('login.html');
  try {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error || !data.user) return fail();
    const { data: profile, error: profileError } = await supabaseClient.from('usuarios').select('rol,activo,negocio_id').eq('id',data.user.id).single();
    if (profileError || !profile?.activo || !['administrador','empleado','vendedor'].includes(profile.rol) || (profile.rol !== 'administrador' && !profile.negocio_id)) {
      await supabaseClient.auth.signOut();
      document.getElementById('authStatus').textContent = 'Acceso no disponible. Se requiere un usuario activo y autorizado.';
      return;
    }
    window.inventoryProfile = Object.freeze({...profile, userId: data.user.id});
    document.getElementById('logout').onclick = async () => {
      document.body.style.visibility = 'hidden';
      const {error} = await supabaseClient.auth.signOut();
      if (error) { document.body.style.visibility = ''; alert('No se pudo cerrar sesión.'); return; }
      fail();
    };
    for (const src of ['reports.js','scanner.js','photo.js','sales.js','sales-history.js','billing-settings.js','billing.js','movements-demo.js','calendar-cloud.js','app.js']) {
      await new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = src; script.onload = resolve; script.onerror = reject;
        document.body.appendChild(script);
      });
    }
    document.getElementById('authStatus').remove();
    document.getElementById('inventory').style.display = 'contents';
    supabaseClient.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { document.body.style.visibility = 'hidden'; fail(); }
    });
  } catch (error) {
    document.getElementById('authStatus').textContent = 'No se pudo verificar el acceso. Recarga la página o vuelve a iniciar sesión.';
  }
})();