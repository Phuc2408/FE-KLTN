import { ImageResponse } from "next/og";

/** Generated once at build time and reused for Open Graph and Twitter cards. */
export const alt = "LaTeX Studio — FTISU Research Lab";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    padding: "80px",
                    // Flat fills only: the renderer interpolates gradients through
                    // grey, and a flat ground also compresses ~10x smaller.
                    backgroundColor: "#fbf8ff",
                    borderLeft: "24px solid #15157d",
                }}
            >
                <div
                    style={{
                        fontSize: 24,
                        letterSpacing: 3,
                        color: "#464652",
                        textTransform: "uppercase",
                    }}
                >
                    FTISU Research Lab · University of Information Technology
                </div>

                <div
                    style={{
                        marginTop: 28,
                        fontSize: 108,
                        fontWeight: 700,
                        color: "#15157d",
                        letterSpacing: -3,
                    }}
                >
                    LaTeX Studio
                </div>

                <div
                    style={{
                        marginTop: 28,
                        width: 220,
                        height: 10,
                        backgroundColor: "#f1c041",
                    }}
                />

                <div
                    style={{
                        marginTop: 36,
                        fontSize: 34,
                        lineHeight: 1.4,
                        color: "#464652",
                        maxWidth: 900,
                    }}
                >
                    Write LaTeX in the browser, compile on the server, read the finished PDF
                    beside your source.
                </div>
            </div>
        ),
        { ...size }
    );
}
