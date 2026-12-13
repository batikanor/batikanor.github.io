/** Count a tag once per achievement, without changing or inventing its label. */
export function getAchievementTags(projects) {
  const counts=new Map();
  for (const project of Array.isArray(projects) ? projects : []) {
    const tags=Array.isArray(project?.technologies) ? project.technologies : [];
    for (const tag of new Set(tags.filter(value => typeof value === 'string' && value.trim()))) {
      counts.set(tag,(counts.get(tag) || 0)+1);
    }
  }
  return [...counts].map(([label,count]) => ({label,count}))
    .sort((a,b) => b.count-a.count || a.label.localeCompare(b.label,'en'));
}

/** The expandable study uses actual project tags; the original list is the fallback. */
export function mountAchievementTags({document:doc=document, projects}={}) {
  if (doc.documentElement.dataset.fieldStudy !== 'tags') return null;
  const field=doc.querySelector('.intro-fact-fields');
  const original=field?.querySelector('.intro-sector-list');
  const label=[...(field?.childNodes || [])].find(node => node.nodeType===3 && node.nodeValue.includes("I've built in:"));
  if (!field || !original || !label || field.querySelector('.intro-field-tags')) return null;
  const tags=getAchievementTags(projects);
  if (!tags.length) return null;

  const wrapper=doc.createElement('div');
  wrapper.className='intro-field-tags';
  const featured=doc.createElement('ul');
  featured.className='intro-field-tags-featured';
  featured.setAttribute('aria-label','Common achievement tags');
  const details=doc.createElement('details');
  details.className='intro-field-tags-all';
  const summary=doc.createElement('summary');
  summary.textContent=`All ${tags.length} achievement tags`;
  const all=doc.createElement('ul');
  all.className='intro-field-tags-list';
  all.setAttribute('aria-label','All achievement tags');
  const item=tag => {
    const li=doc.createElement('li');
    li.textContent=tag.label;
    return li;
  };
  for (const tag of tags.slice(0,8)) featured.append(item(tag));
  for (const tag of [...tags].sort((a,b) => a.label.localeCompare(b.label,'en'))) all.append(item(tag));
  details.append(summary,all);
  wrapper.append(featured,details);
  label.nodeValue=label.nodeValue.replace("I've built in:",'From my achievements:');
  original.hidden=true;
  field.append(wrapper);
  return {count:tags.length};
}
