import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { BlockEditor } from "./block-editor";

describe("BlockEditor", () => {
  const noop = vi.fn();

  afterEach(() => {
    cleanup();
  });

  test("renders with tiptap and prose classes for typography styling", () => {
    render(<BlockEditor content={null} onUpdate={noop} />);
    const editorEl = document.querySelector(".tiptap.prose");
    expect(editorEl).toBeInTheDocument();
  });

  test("does not use prose-sm (headings need full-size distinction)", () => {
    render(<BlockEditor content={null} onUpdate={noop} />);
    const editorEl = document.querySelector(".prose-sm");
    expect(editorEl).not.toBeInTheDocument();
  });

  test("renders toolbar with heading, list, and code block buttons", () => {
    const { container } = render(
      <BlockEditor content={null} onUpdate={noop} />,
    );
    const titles = Array.from(container.querySelectorAll("button")).map(
      (b) => b.title,
    );
    expect(titles).toContain("Heading 1");
    expect(titles).toContain("Heading 2");
    expect(titles).toContain("Heading 3");
    expect(titles).toContain("Bullet list");
    expect(titles).toContain("Numbered list");
    expect(titles).toContain("Code block");
  });

  test("renders headings with correct HTML tags when content provided", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Title" }],
        },
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Subtitle" }],
        },
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: "Section" }],
        },
      ],
    };
    const { container } = render(
      <BlockEditor content={content} onUpdate={noop} />,
    );
    expect(container.querySelector("h1")?.textContent).toBe("Title");
    expect(container.querySelector("h2")?.textContent).toBe("Subtitle");
    expect(container.querySelector("h3")?.textContent).toBe("Section");
  });

  test("renders bullet list with ul and li elements", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Item one" }],
                },
              ],
            },
          ],
        },
      ],
    };
    const { container } = render(
      <BlockEditor content={content} onUpdate={noop} />,
    );
    expect(container.querySelector("ul")).toBeInTheDocument();
    expect(container.querySelector("li")).toBeInTheDocument();
  });

  test("renders ordered list with ol and li elements", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "orderedList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Step one" }],
                },
              ],
            },
          ],
        },
      ],
    };
    const { container } = render(
      <BlockEditor content={content} onUpdate={noop} />,
    );
    expect(container.querySelector("ol")).toBeInTheDocument();
    expect(container.querySelector("li")).toBeInTheDocument();
  });

  test("renders code block with pre and code elements", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "codeBlock",
          attrs: { language: "javascript" },
          content: [{ type: "text", text: "const x = 1;" }],
        },
      ],
    };
    const { container } = render(
      <BlockEditor content={content} onUpdate={noop} />,
    );
    expect(container.querySelector("pre")).toBeInTheDocument();
    expect(container.querySelector("pre code")).toBeInTheDocument();
  });

  test("hides toolbar when editable is false", () => {
    const { container } = render(
      <BlockEditor content={null} onUpdate={noop} editable={false} />,
    );
    const buttons = container.querySelectorAll("button");
    expect(buttons.length).toBe(0);
  });
});
