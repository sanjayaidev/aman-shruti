/* One-time upgrade of settings saved in the database before this revision.
   Applies the client's changes from config.json once; after the next admin save the saved values win. */
(function(g){
g.asUpgrade=function(live,base){
 if(!live||!base||(live.rev||0)>=(base.rev||0))return live;
 var c=JSON.parse(JSON.stringify(live));
 c.rev=base.rev;c.theme=base.theme;c.effects=base.effects;
 c.hero=c.hero||{};
 ['full1','parents1','full2','parents2','blessing','countdownTo'].forEach(function(k){c.hero[k]=base.hero[k]});
 c.families=c.families||{};c.families.show=false;
 c.events=c.events||{};c.events.note=base.events.note;
 var by={};base.events.days.forEach(function(d){d.items.forEach(function(e){by[e.title]=e})});
 (c.events.days||[]).forEach(function(d){(d.items||[]).forEach(function(e){var b=by[e.title];if(b){e.sub=b.sub;e.time=b.time}})});
 c.social=c.social||base.social;
 c.music=base.music;
 return c};
g.asUpgradeLive=function(live){
 return fetch('/config.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(b){return g.asUpgrade(live,b)}).catch(function(){return live})};
if(typeof module!=='undefined')module.exports=g.asUpgrade;
})(typeof window!=='undefined'?window:globalThis);
