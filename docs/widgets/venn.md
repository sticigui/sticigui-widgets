---
title: Venn Diagrams
description: Events as rectangles in S, with their probabilities as areas
---

## Two events

```{anywidget} ../../widgets/venn/dist/widget.mjs
{}
```

Venn diagrams are a way of visualizing sets. This widget lets you highlight the set A, the set B, the universal set S,
the empty set {}, the complement of A (A<sup>c</sup>), the complement of B (B<sup>c</sup>), the intersection of A and B
(AB), the union of A and B (A ∪ B), the intersection of the complement of A with B (A<sup>c</sup>B), and the
intersection of A with the complement of B (AB<sup>c</sup>).

One can think of the relative area of a set to the area of S as a probability. The picture uses that analogy: the
numbers P(A) and P(B) are the areas of A and B as fractions of the area of S; P(AB) is the area of the intersection of
A and B, and P(A or B) is the area of their union.

You can drag the events A and B around, or Tab to one and move it with the arrow keys (Shift moves it farther), which
changes the probability of their intersection and of their union. When A and B do not overlap, they are said to be
disjoint or mutually exclusive. When the probability of the intersection of A and B equals the product of the
probability of A and the probability of B (when P(AB) = P(A)×P(B)), A and B are independent. Try to drag A or B to make
P(AB) = P(A)×P(B) = 30%×20% = 6%; notice how hard it is to make the overlap just right: independence is a very special
relationship between events. The sliders let you adjust the probability of A and the probability of B.

## Three events

```{anywidget} ../../widgets/venn3/dist/widget.mjs
{
  "showConditional": true
}
```

The three-event widget (`venn3`) adds a third event, C, with its regions (AC, BC, ABC) and unions such as A ∪ B ∪ C,
and shows each event's probability on its button. For the collection of all three events to be independent, one needs
P(AB) = P(A)×P(B), P(AC) = P(A)×P(C), P(BC) = P(B)×P(C), and P(ABC) = P(A)×P(B)×P(C). This is quite hard to arrange.

With `showConditional`, it also shows six conditional probabilities: P(A|B), P(A<sup>c</sup>|B), P(B|A), P(A|BC),
P(A<sup>c</sup>|BC), and P(A|(B or C)). The conditional probability of A given B, P(A|B), is P(AB)/P(B), provided P(B)
is not zero. Choosing one highlights the event conditioned on in blue and the part of it in question in yellow.

## Fixed diagrams

With `read_only`, the widget is a picture, with nothing to operate. Its sets can have any names, places and colors, and it
can have points. Screen readers get a description made from where the sets and points are.

```{anywidget} ../../widgets/venn/dist/widget.mjs
{
  "read_only": true,
  "sets": [
    { "name": "B", "at": [0.17, 0.18], "size": [0.68, 0.71], "color": "blue" },
    { "name": "A", "at": [0.5, 0.3], "size": [0.47, 0.53], "color": "yellow", "corner": "right" }
  ],
  "regions": [{ "in": ["A", "B"], "color": "green" }],
  "points": [{ "name": "x", "in": ["A", "B"], "label": "x ∈ A ∩ B" }]
}
```

| Setting | Values | Default |
|---|---|---|
| `read_only` (`readOnly`) | a fixed diagram | `false` |
| `sets` | the sets, in the order they're drawn: `name`, `at` (the top-left corner, `[x, y]`), `size` (`[width, height]`, or one number for both), `color`, and `corner`, where the name goes: `"left"`, `"right"` or `"center"` | A and B, from `pa`, `pb`, `positions` and `highlight` |
| `universe` | S's label, or `""` for none | `"S"` |
| `color` | S's color | white |
| `regions` | parts of the diagram: `in` and `out`, the sets that each is inside and outside, with a `color`, a `label` or both | none |
| `points` | `name`, `in` and `out` as for a region, `label`, and `at`, if the place matters | none |
| `description` | what screen readers say | made from the diagram |

Places and sizes are fractions of S's width and height. Colors are `blue`, `yellow`, `green`, `gray` or a hex code. In names
and labels, `^c` makes the raised c of a complement: `"A^c"`. Here areas aren't probabilities, so sets can have any shape.

A document that can't show widgets, such as a PDF, needs a picture instead. The widget's file also exports `diagram`, which
makes the same picture, and its description, from the same settings, in Node:

```js
import { diagram } from './widgets/venn/widget.mjs';
const { svg, description } = diagram({ sets: [{ name: 'A', at: [0.3, 0.3], size: 0.5, color: 'blue' }] });
```

Save `svg` to a file, and name it as the figure's `placeholder`.

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_Venn('id', {...})` or `new Stici_Venn3('id', {...})` call can pass its parameters unchanged: `venn` for
`Stici_Venn`, `venn3` for `Stici_Venn3`.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `sets` | | 2 or 3 | 2 (3 for `venn3`) |
| `pa`, `pb`, `pc` | | P(A), P(B), P(C), from 0.01 to 1 | 0.3, 0.2, 0.1 |
| `positions` | | where the events' top-left corners lie, as fractions of S's width and height: `{"A": [x, y], ...}` | the original's |
| `highlight` | | the event highlighted at first, by its button: `"AB"`, `"Ac"`, `"A or B"`, `"P(A|B)"`, … | none |
| `show_conditional` | `showConditional` | with three events, offer the six conditional probabilities | `false` |
| `show_probabilities` | `showProbabilities` | with three events, show each event's probability on its button | `true` |
| `title` | | a heading above the widget | none |

The events are rectangles with the proportions of S, as in the original and in the textbook's figures, so their areas
are exactly their probabilities. The overlaps come only from where the events lie.

Where the original differs:

- The original's P(A or B or C) subtracted P(BC) twice and never P(AC). Here it is right.
- The original measured overlaps in screen pixels. Here they are exact.
