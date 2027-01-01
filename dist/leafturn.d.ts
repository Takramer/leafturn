/*!
 * leafturn: a page turn that bends like paper and still behaves like a web page.
 * MIT License, (c) 2026-2027 Thomas Kramer. https://github.com/Takramer/leafturn
 *
 * Pages at rest are your own <img> elements. Only a page in motion is drawn, by WebGL2: a mesh of
 * the leaf wrapped round a cylinder lying on the fold line, so paper bends at any angle, with its
 * shading, a gloss where it rounds over, and the shadows it casts on the pages under it. While a
 * page lifts, its still-flat part stays the <img>, clipped at the fold. No WebGL2, or reduced
 * motion: pages crossfade.
 */
type V = [number, number];
/**
 * A critically damped spring in closed form, from x at velocity v toward `to`: [position, velocity]
 * after t seconds. Read from elapsed time, never stepped, so a move lands the same at 60 or 120 Hz.
 */
export declare const spring: (x: number, v: number, to: number, w: number, t: number) => V;
/** A fold: unit normal n from the dragged corner back to the corner's rest, the corner's distance d
 * past the fold line, roll radius R, the corner held at P, and m, how far the fold may sit from it. */
export type Geo = {
    n: V;
    d: number;
    R: number;
    P: V;
    m: number;
    mx: number;
};
/** The fold for a corner dragged to P (page space: spine at x = 0, the held corner at (W, H)). */
export declare const foldGeometry: (P: V, W: number, H: number, stiffness?: number, focal?: number, margin?: number) => Geo;
export interface BookOptions {
    /** Page height over width. Default: the first image's own ratio. */
    ratio?: number;
    /** The first and last pages stand alone, centred, like a closed book. Default true. */
    cover?: boolean;
    /** How tight a page rolls, as a share of its width: lower is softer paper. Default 0.13. */
    stiffness?: number;
    /** The same for the cover leaves. Default 0.24. */
    coverStiffness?: number;
    /** How far, in CSS px, lifted paper may rise past the book's top or bottom edge. Default 40. */
    margin?: number;
    /** What screen readers hear after a turn. Gets the 1-based page numbers in view. */
    label?: (pages: number[], total: number) => string;
    /** Called after every turn with the spread index (0 is the closed cover). */
    onChange?: (spread: number) => void;
}
export interface Book {
    /** Turn one leaf forward. Presses made during a turn queue up and play faster. */
    next(): void;
    /** Turn one leaf back. */
    prev(): void;
    /** Jump to a spread at once: 0 is the cover, `spreads - 1` the back. */
    go(spread: number): void;
    /** The spread in view. */
    readonly spread: number;
    /** How many spreads there are. */
    readonly spreads: number;
    /** Remove listeners, the canvas and the live region. Your images stay, back as plain children of the root. */
    destroy(): void;
}
/**
 * Turn the `<img>` children of `root` into a book. Each image is one page; an odd count gets a
 * blank page at the end. Returns controls; the pointer, keys and screen-reader parts work alone.
 */
export declare function createBook(root: HTMLElement, options?: BookOptions): Book;
export {};
