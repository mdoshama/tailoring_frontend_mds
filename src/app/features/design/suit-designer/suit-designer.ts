import { ChangeDetectionStrategy, Component } from '@angular/core';
import { JacketDesigner, STUDIO_IMPORTS } from '../jacket-designer/jacket-designer';
import { Outfit } from './suit-parts';

const TEMPLATE = '../jacket-designer/jacket-designer.html';
const STYLES = ['../jacket-designer/jacket-designer.scss', '../stage/studio-extras.scss'];

/**
 * The suit studio: the jacket studio, carried on through the trousers. One cloth, one set of buttons and one
 * lining for both pieces; one order, priced as a suit. Everything it does is in JacketDesigner and suit-parts.ts.
 */
@Component({
  selector: 'app-suit-designer',
  imports: [...STUDIO_IMPORTS],
  templateUrl: TEMPLATE,
  styleUrls: STYLES,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeOverlays()' },
})
export class SuitDesigner extends JacketDesigner {
  protected override outfit(): Outfit {
    return 'SUIT';
  }
}

/** The three-piece studio: the suit studio, carried on through the waistcoat. */
@Component({
  selector: 'app-three-piece-designer',
  imports: [...STUDIO_IMPORTS],
  templateUrl: TEMPLATE,
  styleUrls: STYLES,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeOverlays()' },
})
export class ThreePieceDesigner extends JacketDesigner {
  protected override outfit(): Outfit {
    return 'THREE_PIECE';
  }
}
