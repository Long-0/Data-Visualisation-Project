const colors = {
    orange: "#E69F00",
    skyBlue: "#56B4E9",
    teal: "#009E73",
    yellow: "#F0E442",
    blue: "#0072B2",
    vermillion: "#D55E00",
    reddishPurple: "#CC79A7",
    black: "#000000",
    grey: "#999999",
    ink: "#17233c"
};

const ageGroups = ["0-7", "8-16", "17-25", "26-39", "40-64", "65+"];

const stateDisplayNames = {
    ACT: "ACT",
    NSW: "New South Wales",
    NT: "Northern Territory",
    Qld: "Queensland",
    SA: "South Australia",
    Tas: "Tasmania",
    Vic: "Victoria",
    WA: "Western Australia"
};

const formatNumber = d3.format(",");

const createSvg = (
    selector,
    height = 300,
    margin = { top: 20, right: 24, bottom: 52, left: 64 }
) => {
    const container = d3.select(selector);
    const width = Math.max(
        320,
        container.node().getBoundingClientRect().width
    );

    const svg = container.append("svg")
        .attr("width", "100%")
        .attr("height", height)
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("preserveAspectRatio", "xMidYMid meet")
        .attr("role", "img")
        .attr("aria-label", container.attr("aria-label") || "Data chart");

    return { svg, width, height, margin };
};

const addTooltip = () => {
    const existing = d3.select("body > .tooltip");
    return existing.empty()
        ? d3.select("body").append("div")
            .attr("class", "tooltip")
            .style("opacity", 0)
        : existing;
};

const bindTooltip = (selection, tooltip, getHtml) => {
    let pinned = false;

    const show = (event, datum) => {
        tooltip.style("opacity", 1).html(getHtml(datum));
        if (event && event.clientX != null) {
            tooltip
                .style("left", `${event.clientX + 12}px`)
                .style("top", `${event.clientY - 30}px`);
        } else {
            const node = event ? event.currentTarget : null;
            const rect = node && node.getBoundingClientRect
                ? node.getBoundingClientRect()
                : null;
            if (rect) {
                tooltip
                    .style("left", `${rect.left + rect.width / 2 + 12}px`)
                    .style("top", `${rect.top - 8}px`);
            }
        }
    };

    const hide = () => {
        if (!pinned) tooltip.style("opacity", 0);
    };

    selection
        .on("mouseenter", (event, d) => show(event, d))
        .on("mousemove", event => {
            tooltip
                .style("left", `${event.clientX + 12}px`)
                .style("top", `${event.clientY - 30}px`);
        })
        .on("mouseleave", hide)
        .on("focus", (event, d) => show(event, d))
        .on("blur", hide)
        .on("click", (event, d) => {
            pinned = !pinned;
            selection.attr("aria-pressed", datum => datum === d ? String(pinned) : "false");
            show(event, d);
        })
        .on("keydown", (event, d) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                pinned = !pinned;
                selection.attr("aria-pressed", datum => datum === d ? String(pinned) : "false");
                show(event, d);
            }
            if (event.key === "Escape") {
                pinned = false;
                selection.attr("aria-pressed", "false");
                tooltip.style("opacity", 0);
            }
        });
};

const addYAxisGrid = (svg, y, width, margin) => {
    svg.append("g")
        .attr("class", "grid-line")
        .attr("transform", `translate(${margin.left},0)`)
        .call(
            d3.axisLeft(y)
                .tickSize(-(width - margin.left - margin.right))
                .tickFormat("")
        );
};

const addXAxisGrid = (svg, x, height, margin) => {
    svg.append("g")
        .attr("class", "grid-line")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(
            d3.axisBottom(x)
                .tickSize(-(height - margin.top - margin.bottom))
                .tickFormat("")
        );
};

const addAxisLabels = (svg, width, height, margin, xLabel, yLabel) => {
    svg.append("text")
        .attr("class", "axis-label")
        .attr("x", (width + margin.left - margin.right) / 2)
        .attr("y", height - 8)
        .attr("text-anchor", "middle")
        .text(xLabel);

    svg.append("text")
        .attr("class", "axis-label")
        .attr("x", margin.left)
        .attr("y", 12)
        .attr("text-anchor", "start")
        .text(yLabel);
};

