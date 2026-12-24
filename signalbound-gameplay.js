(function exposeSignalboundGameplay(root) {
  const modifiers = [
    { id: 'clear-skies', title: 'Clear skies', description: 'Expeditions return 15% faster.', durationMultiplier: 0.85, rewardMultiplier: 1, riskAdjustment: 0, eventAdjustment: 0 },
    { id: 'rich-vein', title: 'Rich seams', description: 'Recover 20% more research data.', durationMultiplier: 1, rewardMultiplier: 1.2, riskAdjustment: 0, eventAdjustment: 0 },
    { id: 'unstable-frontier', title: 'Unstable frontier', description: 'Higher hull risk, but 25% more research data.', durationMultiplier: 1, rewardMultiplier: 1.25, riskAdjustment: 0.08, eventAdjustment: 0 },
    { id: 'signal-storm', title: 'Signal storm', description: 'Expedition events are more likely to appear.', durationMultiplier: 1, rewardMultiplier: 1, riskAdjustment: 0, eventAdjustment: 0.2 }
  ];

  function dayKey(date = new Date()) {
    return date.toISOString().slice(0, 10);
  }

  function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      result ^= value.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  }

  function modifierFor(routeId, date = new Date()) {
    if (typeof routeId !== 'string' || !routeId) return modifiers[0];
    return modifiers[hash(`${dayKey(date)}:${routeId}`) % modifiers.length];
  }

  function getModifier(id) {
    return modifiers.find(modifier => modifier.id === id) || null;
  }

  function dailyBounty(routes, date = new Date()) {
    if (!Array.isArray(routes) || !routes.length) return null;
    const route = routes[hash(`${dayKey(date)}:bounty`) % routes.length];
    if (!route || typeof route.id !== 'string' || !Number.isFinite(route.reward) || route.reward < 0) return null;
    return {
      routeId: route.id,
      routeName: route.name,
      reward: Math.max(10, Math.ceil(route.reward * 0.75))
    };
  }

  function durationSeconds(seconds, modifier) {
    return Math.max(1, Math.ceil(seconds * modifier.durationMultiplier));
  }

  function researchReward(reward, modifier) {
    return Math.max(0, Math.floor(reward * modifier.rewardMultiplier));
  }

  function hullRisk(risk, modifier, reduction = 0) {
    return Math.min(1, Math.max(0, risk + modifier.riskAdjustment - reduction));
  }

  function eventChance(chance, modifier) {
    return Math.min(0.95, Math.max(0, chance + modifier.eventAdjustment));
  }

  root.SIGNALBOUND_GAMEPLAY = Object.freeze({
    dayKey, modifierFor, getModifier, dailyBounty, durationSeconds, researchReward, hullRisk, eventChance
  });
})(typeof window === 'undefined' ? globalThis : window);
