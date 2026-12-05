import { useState } from 'react';
import { useTemplate } from '../db/hooks';
import type { Template } from '../db/types';
import type { MenuAction } from './ActionMenu';
import { HouseRulesDialog } from './HouseRulesDialog';
import { BookIcon, HouseIcon } from './Icons';
import { RulesLinkSheet } from './RulesLinkSheet';

interface Open {
  mode: 'house' | 'link';
  /** The card as it was when the menu item was picked (a game's copy if the card was deleted). */
  card: Template;
  /** Id of the saved card to edit, or null if it no longer exists. */
  editableId: string | null;
}

/** Open the official rules in the browser (a new tab, or Chrome over the installed app). */
export function openRuleBook(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * "Rule book" and "House rules" menu items for a card, plus the dialogs they
 * open. Used by the game's ⋮ menu and the card menu on Home.
 */
export function useCardRules() {
  const [open, setOpen] = useState<Open | null>(null);
  // Read the saved card live, so the dialog shows edits as soon as they're saved.
  const live = useTemplate(open?.editableId ?? undefined);
  const card = live ?? open?.card;

  const actionsFor = (template: Template, editableId: string | null): MenuAction[] => {
    const actions: MenuAction[] = [];
    if (template.rulesUrl) {
      const url = template.rulesUrl;
      actions.push({ label: 'Rule book', icon: <BookIcon />, onSelect: () => openRuleBook(url) });
    } else if (editableId) {
      actions.push({
        label: 'Add a rule book link…',
        icon: <BookIcon />,
        onSelect: () => setOpen({ mode: 'link', card: template, editableId }),
      });
    }
    actions.push({
      label: 'House rules',
      icon: <HouseIcon />,
      onSelect: () => setOpen({ mode: 'house', card: template, editableId }),
    });
    return actions;
  };

  const dialogs = (
    <>
      <HouseRulesDialog
        open={open?.mode === 'house'}
        name={card?.name ?? ''}
        text={card?.houseRules ?? ''}
        templateId={open?.editableId ?? null}
        onClose={() => setOpen(null)}
      />
      {open?.mode === 'link' && open.editableId ? (
        <RulesLinkSheet
          open
          templateId={open.editableId}
          name={card?.name ?? ''}
          onClose={() => setOpen(null)}
          onSaved={() => setOpen(null)}
        />
      ) : null}
    </>
  );

  return { actionsFor, dialogs };
}
