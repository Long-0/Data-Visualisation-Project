const dataPath = "Data/processed/";

d3.csv(`${dataPath}national_annual.csv`, d => ({
    year: d["Calendar year"],
    hospitalisations: +d.Hospitalisations,
})).then(data => {
    nationalData = data;
    drawNationalChart(data);
    drawNationalChangeChart(data);
    renderMetricCards();
});

let stateData = [];
let roadUserData = [];
let ageData = [];
let nationalData = [];
let firstNationsData = [];
let firstNationsAgeData = [];
let activePage = "national";

const metricChangeText = (current, previous, currentYear, previousYear) => {
    if (previous == null || previousYear < 2011) return "First year available";
    if (previous === 0) return `${currentYear} vs ${previousYear} (no previous value)`;

    const change = ((current - previous) / previous) * 100;
    const sign = change > 0 ? "+" : "";
    const arrow = change > 0 ? "↑ " : change < 0 ? "↓ " : "→ ";
    return `${currentYear} vs ${previousYear} (${arrow}${sign}${change.toFixed(1)}%)`;
};

const updateMetricChange = (selector, text, current, previous) => {
    d3.select(selector)
        .text(text)
        .classed("metric-change--increase", previous != null && previous !== 0 && current > previous)
        .classed("metric-change--decrease", previous != null && previous !== 0 && current < previous);
};

const drawMetricSparkline = (selector, rows, valueAccessor) => {
    const points = rows.slice()
        .sort((a, b) => d3.ascending(+a.year, +b.year))
        .map(row => ({ year: row.year, value: valueAccessor(row) }))
        .filter(point => Number.isFinite(point.value));
    const svg = d3.select(selector)
        .attr("viewBox", "0 0 100 34")
        .attr("preserveAspectRatio", "none")
        .attr(
            "aria-label",
            points.length
                ? `Hospital admissions trend from ${points[0].year} to ${points[points.length - 1].year}`
                : "Hospital admissions trend"
        );

    svg.selectAll("*").remove();
    if (points.length < 2) {
        d3.select(`${selector}-period`).text("");
        return;
    }

    d3.select(`${selector}-period`)
        .text(`${points[0].year}–${points[points.length - 1].year}`);
    const values = points.map(point => point.value);
    const extent = d3.extent(values);
    const spread = extent[1] - extent[0] || extent[1] || 1;
    const x = d3.scaleLinear().domain([0, points.length - 1]).range([2, 98]);
    const y = d3.scaleLinear()
        .domain([extent[0] - spread * 0.1, extent[1] + spread * 0.1])
        .range([30, 4]);

    svg.append("path")
        .attr("d", d3.area()
            .x((value, index) => x(index))
            .y0(32)
            .y1(point => y(point.value))(points));
    svg.append("polyline")
        .attr("points", points.map((point, index) =>
            `${x(index)},${y(point.value)}`
        ).join(" "));

    const endpoint = svg.append("circle")
        .datum(points[points.length - 1])
        .attr("class", "sparkline-endpoint")
        .attr("cx", x(points.length - 1))
        .attr("cy", y(points[points.length - 1].value))
        .attr("r", 3)
        .attr("tabindex", 0)
        .attr("aria-label", `${points[points.length - 1].year}: ${formatNumber(points[points.length - 1].value)} hospital admissions`);
    bindTooltip(endpoint, addTooltip(), point =>
        `<strong>${point.year}</strong><br>${formatNumber(point.value)} hospital admissions`
    );
};

const updateMetricVisibility = () => {
    let visibleCount = 0;
    d3.selectAll(".metric-card").each(function () {
        const pages = d3.select(this).attr("data-findings").split(/\s+/);
        const waitingForPageData = (activePage === "first-nations" &&
            this.id === "metric-admissions-card" &&
            !firstNationsData.length) ||
            (activePage === "age" &&
                this.id === "metric-admissions-card" &&
                !ageData.length);
        const visible = pages.includes(activePage) && !waitingForPageData;
        this.hidden = !visible;
        if (visible) visibleCount += 1;
    });

    d3.select(".metric-grid")
        .attr("data-visible-count", visibleCount)
        .property("hidden", visibleCount === 0);
};

const renderMetricCards = () => {
    updateMetricVisibility();
    const selectedYear = +d3.select("#year-filter").property("value");
    const annual = nationalData.find(row => +row.year === selectedYear);
    const stateRows = stateData.filter(row => row.year === selectedYear);
    const roadUserRows = roadUserData.filter(row => row.year === selectedYear);
    const previousYear = selectedYear - 1;
    const previousAnnual = nationalData.find(row => +row.year === previousYear);

    if (activePage === "first-nations") {
        const firstNationsRows = firstNationsData
            .filter(row => row.status === "First Nations people")
            .sort((a, b) => d3.ascending(a.year, b.year));
        const selectedFirstNations = firstNationsRows.find(row => row.year === selectedYear);
        const firstNationsBaseline = firstNationsRows.find(row => row.year === 2011);
        if (!selectedFirstNations || !firstNationsBaseline) return;

        d3.select("#metric-admissions-label").text("First Nations admissions");
        d3.select("#metric-admissions").text(formatNumber(selectedFirstNations.hospitalisations));
        updateMetricChange(
            "#metric-admissions-change",
            selectedYear === 2011
                ? "Baseline year"
                : metricChangeText(
                    selectedFirstNations.hospitalisations,
                    firstNationsBaseline.hospitalisations,
                    selectedYear,
                    2011
                ),
            selectedFirstNations.hospitalisations,
            selectedYear === 2011 ? null : firstNationsBaseline.hospitalisations
        );
        drawMetricSparkline(
            "#metric-admissions-sparkline",
            firstNationsRows,
            row => row.hospitalisations
        );
    } else if (activePage === "age") {
        const selectedSex = d3.select("#age-sex-filter").property("value") || "All";
        const ageSexRows = ageData.filter(row =>
            row.year === selectedYear &&
            ["Female", "Male"].includes(row.sex) &&
            (selectedSex === "All" || row.sex === selectedSex)
        );
        const leadingAgeSex = d3.greatest(ageSexRows, row => row.hospitalisations);
        if (!leadingAgeSex) return;

        const previousAgeSex = ageData.find(row =>
            row.year === previousYear &&
            row.age === leadingAgeSex.age &&
            row.sex === leadingAgeSex.sex
        );
        d3.select("#metric-admissions-label").text("Highest age-sex group");
        d3.select("#metric-admissions").text(formatNumber(leadingAgeSex.hospitalisations));
        const previousValue = previousAgeSex && previousAgeSex.hospitalisations;
        updateMetricChange(
            "#metric-admissions-change",
            `${leadingAgeSex.sex}, ${leadingAgeSex.age} · ${metricChangeText(
                leadingAgeSex.hospitalisations,
                previousValue,
                selectedYear,
                previousYear
            )}`,
            leadingAgeSex.hospitalisations,
            previousValue
        );
        drawMetricSparkline(
            "#metric-admissions-sparkline",
            ageData
                .filter(row => row.age === leadingAgeSex.age && row.sex === leadingAgeSex.sex)
                .sort((a, b) => d3.ascending(a.year, b.year)),
            row => row.hospitalisations
        );
    } else if (annual) {
        d3.select("#metric-admissions-label").text("Hospital admissions");
        d3.select("#metric-admissions").text(formatNumber(annual.hospitalisations));
        updateMetricChange(
            "#metric-admissions-change",
            metricChangeText(
                annual.hospitalisations,
                previousAnnual && previousAnnual.hospitalisations,
                selectedYear,
                previousYear
            ),
            annual.hospitalisations,
            previousAnnual && previousAnnual.hospitalisations
        );
        drawMetricSparkline("#metric-admissions-sparkline", nationalData, row => row.hospitalisations);
    } else {
        return;
    }

    if (!stateRows.length || !roadUserRows.length) return;
    const leadingState = d3.greatest(stateRows, row => row.hospitalisations);
    const previousState = stateData.find(row =>
        row.year === previousYear && row.state === leadingState.state
    );
    const leadingRoadUser = d3.greatest(roadUserRows, row => row.hospitalisations);
    const previousRoadUser = roadUserData.find(row =>
        row.year === previousYear && row.roadUser === leadingRoadUser.roadUser
    );

    d3.select("#metric-leading-state").text(stateDisplayNames[leadingState.state] || leadingState.state);
    const previousStateValue = previousState && previousState.hospitalisations;
    updateMetricChange(
        "#metric-leading-state-change",
        `${formatNumber(leadingState.hospitalisations)} admissions · ${metricChangeText(
            leadingState.hospitalisations,
            previousStateValue,
            selectedYear,
            previousYear
        )}`,
        leadingState.hospitalisations,
        previousStateValue
    );
    drawMetricSparkline(
        "#metric-leading-state-sparkline",
        stateData.filter(row => row.state === leadingState.state),
        row => row.hospitalisations
    );

    d3.select("#metric-leading-road-user").text(leadingRoadUser.roadUser);
    const previousRoadUserValue = previousRoadUser && previousRoadUser.hospitalisations;
    updateMetricChange(
        "#metric-leading-road-user-change",
        `${formatNumber(leadingRoadUser.hospitalisations)} admissions · ${metricChangeText(
            leadingRoadUser.hospitalisations,
            previousRoadUserValue,
            selectedYear,
            previousYear
        )}`,
        leadingRoadUser.hospitalisations,
        previousRoadUserValue
    );
    drawMetricSparkline(
        "#metric-leading-road-user-sparkline",
        roadUserData.filter(row => row.roadUser === leadingRoadUser.roadUser),
        row => row.hospitalisations
    );
};

const updateAgeChartTitle = (year, selectedSex) => {
    d3.select("#age-chart-title").text(
        selectedSex === "All"
            ? `Hospital admission counts by age and sex in ${year}`
            : `Hospital admission counts by age group for ${selectedSex.toLowerCase()} patients in ${year}`
    );
};

d3.csv(`${dataPath}state_trends.csv`, d => ({
    year: +d["calendar year"],
    state: d.state,
    hospitalisations: +d.hospitalisations
})).then(data => {
    stateData = data;
    const selectedYear = +d3.select("#year-filter").property("value");
    drawStateChart(data, selectedYear);
    drawStateTrendChart(data, selectedYear);
    renderMetricCards();
});

d3.csv(`${dataPath}road_user_trends.csv`, d => ({
    year: +d["Calendar year"],
    roadUser: d["Road user group"],
    hospitalisations: +d.Hospitalisations
})).then(data => {
    roadUserData = data;
    drawRoadUserChart(data);
    drawRoadUserTrendChart(data, +d3.select("#year-filter").property("value"));
    renderMetricCards();
});

d3.csv(`${dataPath}age_severity.csv`, d => ({
    year: +d["Calendar year"],
    age: d["Age group"],
    sex: d.Sex,
    hospitalisations: +d.Hospitalisations
})).then(data => {
    ageData = data;
    const selectedSex = d3.select("#age-sex-filter").property("value") || "All";
    updateAgeChartTitle(+d3.select("#year-filter").property("value"), selectedSex);
    drawAgeChart(data, +d3.select("#year-filter").property("value"), selectedSex);
    drawAgeTrendChart(data, selectedSex);
    renderMetricCards();
});

d3.csv(`${dataPath}first_nations_trends.csv`, d => ({
    year: +d["Calendar year"],
    status: d["First Nations status"],
    hospitalisations: +d.Hospitalisations
})).then(data => {
    firstNationsData = data;
    drawFirstNationsChart(data);
    renderMetricCards();
});

d3.csv(`${dataPath}first_nations_age.csv`, d => ({
    year: +d["Calendar year"],
    age: d["Age group"],
    hospitalisations: +d.Hospitalisations
})).then(data => {
    firstNationsAgeData = data;
    if (window.location.hash === "#first-nations") {
        drawFirstNationsAgeChart(
            data,
            d3.select("#first-nations-age-filter").property("value") || "All"
        );
    }
});

d3.select("#year-filter").on("change", function () {
    const selectedYear = +this.value;
    renderMetricCards();
    d3.select("#state-chart-title").text(
        `Hospital admission counts by state in ${selectedYear}`
    );
    d3.select("#road-user-chart-title").text(
        `Hospital admissions by road-user group in ${selectedYear}`
    );
    updateAgeChartTitle(
        selectedYear,
        d3.select("#age-sex-filter").property("value") || "All"
    );
    if (stateData.length) {
        drawStateChart(stateData, selectedYear);
        drawStateTrendChart(stateData, selectedYear);
    }
    if (roadUserData.length) {
        drawRoadUserChart(roadUserData, selectedYear);
        drawRoadUserTrendChart(roadUserData, selectedYear);
    }
    if (ageData.length) {
        drawAgeChart(
            ageData,
            selectedYear,
            d3.select("#age-sex-filter").property("value") || "All"
        );
    }
});

d3.select("#age-sex-filter").on("change", function () {
    const selectedSex = this.value;
    const selectedYear = +d3.select("#year-filter").property("value");
    updateAgeChartTitle(selectedYear, selectedSex);
    renderMetricCards();
    if (ageData.length) {
        drawAgeChart(ageData, selectedYear, selectedSex);
        drawAgeTrendChart(ageData, selectedSex);
    }
});

d3.select("#first-nations-age-filter").on("change", function () {
    if (firstNationsAgeData.length) {
        drawFirstNationsAgeChart(firstNationsAgeData, this.value);
    }
});

const showChartPage = pageName => {
    activePage = pageName;
    updateMetricVisibility();
    renderMetricCards();
    d3.selectAll("body > .tooltip").remove();
    d3.selectAll(".chart-card-page")
        .attr("hidden", function () {
            return d3.select(this).attr("data-chart-page") === pageName ? null : true;
        });

    d3.selectAll(".header-navigation nav a")
        .classed("active", function () {
            return d3.select(this).attr("data-page") === pageName;
        })
        .attr("aria-current", function () {
            return d3.select(this).attr("data-page") === pageName ? "page" : null;
        });

    d3.select(".dashboard-controls").style("display", "flex");
    d3.select("#age-sex-filter").property("hidden", pageName !== "age");
    d3.select('label[for="age-sex-filter"]').property("hidden", pageName !== "age");
    d3.select("#first-nations-age-filter").property("hidden", pageName !== "first-nations");
    d3.select('label[for="first-nations-age-filter"]')
        .property("hidden", pageName !== "first-nations");

    requestAnimationFrame(() => {
        if (pageName === "national" && nationalData.length) {
            d3.select("#national-chart").html("");
            drawNationalChart(nationalData);
            drawNationalChangeChart(nationalData);
        } else if (pageName === "state" && stateData.length) {
            const selectedYear = +d3.select("#year-filter").property("value");
            drawStateChart(stateData, selectedYear);
            drawStateTrendChart(stateData, selectedYear);
        } else if (pageName === "road-user" && roadUserData.length) {
            const selectedYear = +d3.select("#year-filter").property("value");
            drawRoadUserChart(roadUserData, selectedYear);
            drawRoadUserTrendChart(roadUserData, selectedYear);
        } else if (pageName === "age" && ageData.length) {
            const selectedSex = d3.select("#age-sex-filter").property("value") || "All";
            updateAgeChartTitle(
                +d3.select("#year-filter").property("value"),
                selectedSex
            );
            drawAgeChart(
                ageData,
                +d3.select("#year-filter").property("value"),
                selectedSex
            );
            drawAgeTrendChart(ageData, selectedSex);
        } else if (pageName === "first-nations" && firstNationsData.length) {
            d3.select("#first-nations-chart").html("");
            drawFirstNationsChart(firstNationsData);
            if (firstNationsAgeData.length) {
                drawFirstNationsAgeChart(
                    firstNationsAgeData,
                    d3.select("#first-nations-age-filter").property("value") || "All"
                );
            }
        }
    });
};

d3.selectAll(".header-navigation nav a").on("click", function (event) {
    event.preventDefault();
    const pageName = d3.select(this).attr("data-page");
    window.location.hash = pageName;
    showChartPage(pageName);
});

const validPages = ["overview", "national", "state", "road-user", "age", "first-nations"];
const initialPage = window.location.hash.slice(1);
showChartPage(validPages.includes(initialPage) ? initialPage : "overview");

window.addEventListener("hashchange", () => {
    const pageName = window.location.hash.slice(1);
    showChartPage(validPages.includes(pageName) ? pageName : "overview");
});

let resizeTimer;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        const pageName = window.location.hash.slice(1) || "overview";
        showChartPage(validPages.includes(pageName) ? pageName : "overview");
    }, 180);
});
