#pragma once
#include "properties.hpp"
#include "city.hpp"
#include "dressing.hpp"

namespace jf {
struct Interior : Craft {
    using Craft::Craft;
    Paint plaster{0x67727b,WALL},blue{0x42596c,WALL},mint{0x5f8978,GLAZE,.46},
          putty{0xeddbbd,GLAZE,.51},grout{0x827d77,WALL},tile{0xede5d5,TILE,.29},
          floor{0xa97550,WOOD,.44},terracotta{0xb8583b,GLAZE,.48},dusk{0x373d4c,WALL};
    void panel(V p,float w,float h,float trim,Paint wood){
        box(p,{w,h,29},4,wood);
        for(float s:{-1.f,1.f}){
            box(p+V{0,(h-trim)*.5f*s,17},{w,trim,11},3,wood);
            box(p+V{(w-trim)*.5f*s,0,17},{trim,h-2*trim,11},3,wood);
        }
    }
    void handle(V p,bool vertical,float size=138){
        Scope local(g,Frame{p}.turn(Z,vertical?pi*.5f:0));
        for(float s:{-1.f,1.f}){
            stud({s*(size*.5f-12),0,0},11,6,brass,12);
            stud({s*(size*.5f-12),0,3},5,31,brass,12);
            g.oval({s*size*.5f,0,31},vec(7),brass,10,6);
        }
        g.rod({-size*.5f,0,31},{size*.5f,0,31},7,brass);
    }
    void cupboard(V p,float w,float h,bool upper=false){
        int n=std::max(2,int(roundf(w/371)));float dx=w/n;
        float depth=upper?360:573;
        box(p-Z*depth*.5f,{w,h,depth},3,sage.tint(.58));
        for(int i=0;i<n;i++){
            V center=p+X*((i-(n-1)*.5f)*dx)+Z*14;
            panel(center,dx-5,h-4,46,mint);
            handle(center+V{(i%2?-1:1)*(dx*.5f-25),(h*.5f-106)*(upper?-1:1),19},true);
        }
    }
    void wallTiles(V p,int w,int h,float sz){
        box(p-Z*12,{w*sz,h*sz,18},0,grout);
        Dice d{713};
        for(int i=0;i<w;i++)for(int j=0;j<h;j++)
            box(p+V{(i-(w-1)*.5f)*sz,(j-(h-1)*.5f)*sz,d.range(-1,1)},{sz-2,sz-2,13},6,tile.tint(d.range(.932f,1.024f)));
    }
    void herbJar(V p,float r,float h,Paint m){
        cylinder(p,r,h,m,22,r*.15f);band(p+Y*(h-3),r,2,m,20,6);
        cylinder(p+Y*h,r*.98f,19,honey,24,4);
        cylinder(p+Y*(h+17),r*.25f,12,oak,16,4);
    }
    void bottle(V p,float r,float h,Paint m){
        Frame f{p,X*r,Y*h,Z*r};Scope s(g,f);
        spin({},{{0,0},{.85f,0},{1,.022f},{1,.61f},{.94f,.65f},{.46f,.73f},{.33f,.77f},{.33f,.91f},{.39f,.91f},{.39f,.94f},{0,.94f}},m,18);
        cylinder({0,.938f,0},.37f,.062f,brass,14,.01f);
    }
    void tools(V p){
        cylinder(p,68,162,putty,24,9);
        band(p+Y*154,65,6,teal);
        cylinder(p+Y*161,56,2,walnut,20,.4f);
        for(int i=0;i<5;i++){
            float a=i*2.4f;
            V d={sinf(a),0,cosf(a)},base=p+Y*130+d*33,b=base+d*(49+8*cosf(i*6))+Y*(170+i*14);
            Paint wood=i%2?honey:maple;
            g.rod(base,b,9,wood,10);
            Scope s(g,Frame{b}.turn(Y,a).turn(X,.3f));
            if(i%2){
                box({0,32,0},{66,105,14},6,wood);
                for(float x:{-15.f,0.f,15.f})box({x,39,7},{4,54,1},0,oak);
            }else g.oval({0,18,0},{34,53,13},wood,16,10);
        }
    }
    void sink(){
        box({584,641,-2020},{692,435,555},2,sage);
        cupboard({580,442,-1730},686,745);
        box({581,845,-1709},{686,70,42},5,mint);
        box({580,878,-2246},{710,44,108},4,putty);
        box({580,878,-1741},{710,44,122},4,putty);
        box({267,878,-1997},{84,44,392},5,putty);
        box({795,878,-1997},{280,44,392},5,putty);
        box({480,808,-1997},{352,12,400},6,iron);
        for(float s:{-1.f,1.f}){
            box({480+s*175,858,-1997},{10,91,404},4,nickel);
            box({480,858,-1997+194*s},{352,88,11},4,nickel);
        }
        cylinder({458,900,-2225},26,65,nickel);
        g.curve({Q{458,950,-2225,14},Q{458,1140,-2225,14},Q{458,1193,-2197,14},Q{458,1215,-2145,14},Q{458,1197,-2072,14},Q{458,1135,-2054,16}},nickel,25,14);
        cylinder({458,1126,-2054},18,27,iron);
        g.rod({459,955,-2225},{515,1040,-2225},7,iron);
        bottle({320,900,-2217},39,159,teal);
        tools({806,900,-2201});
        box({758,908,-1907},{256,16,211},6,maple);
    }
    void range(){
        box({1270,453,-2010},{649,885,567},9,mint);
        box({1270,294,-1714},{631,484,56},12,carbon);
        box({1270,275,-1680},{534,329,23},10,night);
        box({1270,606,-1707},{627,189,49},7,mint);handle({1270,703,-1689},false,494);
        box({1270,804,-1698},{642,118,27},4,sage);
        for(int i=0;i<5;i++){
            V p={1047.f+i*111,811,-1686};stud(p,37,11,brass);stud(p+Z*9,32,29,carbon);
            box(p+V{0,18,39},{4,20,3},1,putty);
        }
        box({1270,901,-1994},{660,41,630},10,carbon);
        for(int i=0;i<2;i++)for(int j=0;j<2;j++){
            float x=i==0?1270.f:1492.f;
            if(i==0&&j==1)x=1112;
            V p={x,922,-1850.f-j*294};
            float r=i?74:106;
            cylinder(p,r*.67f,19,iron,26,5);
            band(p+Y*15,r*.81f,7,iron,28);
            for(int k=0;k<6;k++){
                V d={sinf(k*pi/3),0,cosf(k*pi/3)};
                g.rod(p+d*r*.4f+Y*27,p+d*r+Y*27,7,carbon,8);
            }
        }
        box({1270,1642,-2085},{667,90,430},16,putty);
        box({1270,1594,-2053},{598,14,307},4,iron);
        for(float x:{1070.f,1470.f})cylinder({x,1584,-1924},51,11,Paint(0xffcf8c,LAMP,3));
        box({1270,1720,-2117},{642,89,360},14,putty);
    }
    void pinned(V p,float w,float h,Page page,float yaw){
        Scope s(g,Frame{p}.turn(Z,yaw));
        box({0,0,-.82f},{w,h,1.5f},0,Paint(0xf7e2b6,PAPER));
        card({},w,h,page);
        for(float sign:{-1.f,1.f}){
            V a={w*.39f*sign,h*.428f,1};
            stud(a,15,7,carbon);
            stud(a+Z*6,15.7f,14,sign<0?coral:teal);
        }
    }
    void refrigerator(){
        box({1950,936,-2087},{668,1855,410},32,putty,2);
        box({1950,656,-1917},{668,1292,437},30,putty,2);
        for(float x:{1648.f,2252.f})box({x,1571,-1825},{65,536,266},24,putty,2);
        box({1950,1829,-1843},{668,69,305},24,putty,2);
        box({1950,662,-1678},{653,1246,124},37,putty,3);
        box({1950,1284,-1704},{598,9,74},4,walnut);
        pinned({1900,1120,-1611},211,297,SCHOOL,-.03);
        pinned({2122,1210,-1612},122,94,POSTCARD,.21);
        pinned({2054,831,-1610},216,263,CRAYON,-.13);
        pinned({1835,752,-1610},137,163,PHOTO,.15);
        for(float y:{795.f,1153.f})stud({1687,y,-1620},20,61,brass);
        g.rod({1687,767,-1568},{1687,1171,-1568},13,brass);
        for(float y:{770.f,1171.f})g.oval({1687,y,-1568},vec(13),brass,12,7);
        // Ada's other treasures are on the side facing the breakfast table.
        {
            Scope side(g,Frame{{1610,1270,-1970}}.turn(Y,-pi*.5f));
            pinned({0,35,0},272,247,CRAYON,.085);
            pinned({-30,317,0},188,139,POSTCARD,-.14f);
        }
        box({1950,1571,-1878},{581,504,65},11,white);
        for(float y:{1335.f,1797.f})box({1950,y,-1763},{568,46,193},6,white);
        box({1950,1768,-1754},{496,10,63},4,Paint(0xc3ecff,LAMP,2.61));
        for(int i=0;i<12;i++)box({1719.f+i*42,1694,-1842},{26,9,6},2,iron);
        for(float y:{1369.f,1562.f}){
            box({1950,y,-1754},{558,11,181},4,white);
            box({1950,y,-1666},{556,18,11},4,nickel);
            for(int i=0;i<17;i++){
                float x=1702.f+i*31;
                g.rod({x,y+7,-1841},{x,y+7,-1671},2.4,nickel,6);
            }
        }
        auto package=[&](float x,float y,float w,float h,float angle,Paint m,Page label){
            Scope s(g,Frame{{x,y,-1757}}.turn(Y,angle));
            box({0,h*.5f,0},{w,h,109},5,m);
            card({0,h*.5f,55},w-4,h-4,label);
        };
        package(1778,1571,143,175,-.098f,ochre,WAFFLES);
        package(1919,1571,109,151,.078f,coral,BERRIES);
        package(2062,1571,161,172,-.115f,teal,PEAS);
        package(2164,1377,116,163,.065f,coral,BERRIES);
        package(2042,1377,104,142,-.032f,teal,PEAS);
        for(int i=0;i<3;i++){
            float x=1789+i*8.f,y=1378.f+i*47;
            box({x,y+21,-1757},{181,41,127},17,white,2);
            box({x,y+39,-1757},{189,14,135},5,i==2?teal:coral);
        }
        spin({1932,1379,-1752},{{0,0},{44,0},{51,121},{0,121}},mint);
        cylinder({1932,1494,-1752},54,19,white);
        band({1932,1460,-1752},49,3,linen);
        spin({1891,1863,-1993},{{0,0},{113,0},{187,70},{201,144},{196,148},{187,134},{0,29}},crock,40);
        band({1891,1988,-1993},195,5,white);
        herbJar({2154,1863,-2004},78,173,white);
    }
    void freezer(float angle){
        Scope hinge(g,freezerHinge(angle));
        box({-315,1582,70},{656,544,76},30,putty,3);
        box({-323,1574,24},{579,462,25},11,white);
        for(float y:{1381.f,1574.f}){
            box({-323,y,2},{506,67,57},15,white);
            box({-323,y,-31},{474,7,9},3,nickel);
            for(int i=0;i<5;i++){
                float x=-520.f+99*i;
                box({x,y+58,-2},{81,64+24*cosf(x),56},16,i%2?ochre:coral);
            }
        }
        pinned({-222,1607,111},167,242,CALENDAR,-.097f);
        pinned({-457,1558,111},140,189,POSTCARD,.14f);
        for(float y:{1401.f,1707.f})stud({-577,y,103},20,61,brass);
        g.rod({-577,1381,158},{-577,1728,158},13,brass);
        for(float y:{1381.f,1728.f})g.oval({-577,y,158},vec(13),brass,12,7);
    }
    void kitchen(){
        box({940,105,-2007},{1392,207,534},1,walnut);
        wallTiles({900,1320,-2289},12,8,119);
        cupboard({578,1995,-1943},691,803,true);
        cupboard({1270,2082,-1943},669,636,true);
        box({594,1586,-2100},{662,17,331},4,mint);
        box({583,1574,-1973},{584,7,26},2,Paint(0xffd59a,LAMP,3.3f));
        sink();range();refrigerator();
    }

    void casement(float open){
        Scope hinge(g,Frame{{-1045,938,-2304}}.turn(Y,open*1.07f));
        for(float y:{15.f,880.f})box({297,y,0},{591,29,46},3,night);
        for(float x:{17.f,577.f})box({x,449,0},{28,861,46},3,night);
        handle({577,415,25},true,122);
    }
    void window(){
        box({-750,891,-2235},{1966,46,247},8,putty);
        box({-750,849,-2287},{1886,54,73},4,putty);
        for(float x:{-1650.f,-1050.f,-450.f,150.f})
            box({x,1608,-2311},{60,1404,106},3,night);
        for(float y:{929.f,1861.f,2285.f})
            box({-750,y,-2312},{1804,52,99},4,night);
        box({-750,2263,-2209},{1946,182,252},9,blue);
        box({-750,2177,-2212},{1831,57,94},5,carbon);
        for(int i=0;i<5;i++)box({-750,2166-i*23.f,-2226},{1810,17,71},3,iron);
        // Folded linen curtain, held clear of the middle pane.
        for(float sign:{-1.f,1.f}){
            g.patch(42,12,[&](float u,float v){
                float x=-750+sign*(872-152*u*(1+.55f*sq(1-v)));
                float a=31*u+.7f*v;
                V pos={x,983+1206*v+9*sinf(a),-2199+28*sinf(a)-19*sq(1-v)};
                return Vertex(pos,Paint(0x647885,CLOTH),four(pos),V{.8f*cosf(a),0,1});
            });
        }
        plant({-1457,914,-2198},1.09,1,74);
        plant({-1250,914,-2195},.72);
        plant({-221,914,-2184},.8,2,39);
        plant({-5,914,-2197},.7,1,268);
        // Old cast iron radiator.
        for(int i=0;i<18;i++){
            float x=-1320.f+i*67;
            box({x,418,-2182},{53,629,157},26,putty,2);
            box({x,400,-2106},{31,507,25},11,putty);
        }
        for(float y:{164.f,693.f})g.rod({-1413,y,-2181},{-48,y,-2181},41,putty);
        g.rod({-1401,0,-2181},{-1401,696,-2181},19,iron);
        cylinder({-1401,691,-2181},39,47,putty,13,6);
        Skyline(g).build();
    }
    void door(float open){
        // The apartment is reversed from the camera side of the set.
        Scope hinge(g,entranceHinge(open));
        box({450,1025,-28},{899,2046,55},6,terracotta);
        panel({450,1444,1},677,863,34,terracotta);
        panel({450,474,1},677,684,34,terracotta);
        stud({450,1463,23},14,13,brass);stud({450,1463,36},8,2,night);
        for(float y:{917.f,1159.f}){
            stud({802,y,0},43,28,iron);
            stud({802,y,27},29,24,brass);
            stud({802,y,-55},43,28,iron);
            stud({802,y,-82},29,24,brass);
        }
        g.curve({Q{802,917,31,17},Q{802,917,69,15},Q{781,917,81,13},Q{668,917,81,13}},carbon,16,11);
        g.curve({Q{802,917,-86,17},Q{802,917,-127,15},Q{781,917,-139,13},Q{668,917,-139,13}},carbon,16,11);
        box({206,1985,21},{301,73,51},9,iron);
        g.rod({185,2010,52},{191,2052,112},8,iron);
        g.rod({191,2052,112},{380,2057,44},8,iron);
        for(float y:{211.f,1037.f,1830.f})cylinder({9,y,3},14,132,iron,13,3);
    }
    void jacket(V p,float scale,bool yellow){
        Frame f{p,X*scale,Y*scale,Z*scale};Scope local(g,f.turn(Z,yellow?.057f:-.025f));
        Paint m(yellow?0xdf9627:0x777446,CLOTH,.7f);
        g.patch(32,18,[&](float u,float v){
            float a=u*tau;
            float fold=7*sinf(9*a+v*2)+2*sinf(14*a-v*7);
            float width=profile((const P[]){{0,164},{.21f,152},{.73f,128},{.92f,142},{1,42}},v);
            V pos={(width+fold)*sinf(a),-864+815*v+15*sinf(a*3+v),cosf(a)*(62+fold)+45};
            return Vertex(pos,m,Q{a*114,v*815,0,0});
        },true);
        for(float side:{-1.f,1.f}){
            g.curve({Q{side*49,-53,49,47},Q{side*129,-133,49,59},Q{side*178,-374,64,50},Q{side*195,-677,103,49}},m,19,13);
            g.curve({Q{side*191,-639,97,51},Q{side*195,-677,103,51}},m.tint(.85f),3,13);
            g.curve({Q{side*9,-10,52,38},Q{side*89,-88,87,40},Q{side*11,-251,116,21}},m.tint(1.1f),19,9,X,.51);
            box({side*81,-636,106},{104,119,19},8,m);
        }
        for(int j=0;j<5;j++)stud({0,-288.f-j*90,108},13,10,walnut,10);
        if(yellow)g.oval({0,-42,46},{103,77,47},m,22,11);
    }
    void entry(){
        Dressing(g).corridor();
        Dressing(g).hooks();
        for(float x:{-475.f,475.f})box({x,1059,16},{85,2110,66},6,putty);
        box({0,2078,19},{1038,79,67},6,putty);
        box({1142,1741,37},{1081,155,71},9,oak);
        for(int i=0;i<5;i++){
            float x=694+i*220;
            stud({x,1741,67},21,77,brass);
            g.oval({x,1741,148},vec(28),honey,13,7);
        }
        jacket({864,1730,110},1.08f,false);
        jacket({1245,1735,140},.785f,true);
        g.curve({Q{1500,1085,267,63},Q{1534,1661,228,59},Q{1569,1751,185,56},Q{1627,1628,197,59},Q{1598,937,263,58}},Paint(0x9b3b3a,CLOTH),29,12,X,.36);
        box({1175,436,199},{1120,61,376},15,honey,2);
        for(float x:{683.f,1662.f})for(float z:{79.f,323.f})box({x,213,z},{54,426,49},6,oak);
        box({1160,118,202},{1036,48,335},8,honey);
        box({92,7,413},{918,11,476},3,Paint(0x965737,CLOTH));
        for(int k=0;k<2;k++){
            V p={1422.f+148*k,166,258};
            g.oval(p,{47,32,99},carbon,17,9);
            g.oval(p+Z*11-Y*16,{49,14,103},putty,18,10);
        }
        // Muted common hallway past the door.
        box({0,1192,-2010},{5810,2684,75},1,Paint(0x977766,WALL));
        box({0,401,-1956},{5784,820,58},2,Paint(0x523938,WALL));
        box({0,811,-1912},{5788,42,54},6,oak);
        box({0,-47,-1048},{5700,78,2191},2,walnut);
        panel({-614,1014,-1886},943,2028,66,oak);stud({-252,918,-1856},44,67,brass);
        for(float x:{182.f,1488.f}){
            box({x,1702,-1921},{113,276,101},12,iron);
            cylinder({x,1577,-1858},82,243,Paint(0xffc37f,LAMP,4.8),24,5);
            for(int k=0;k<3;k++)band({x,1579+k*123.f,-1856},83,6,brass);
        }
    }

    void hall(){
        Dressing(g).family();
        for(float x:{-479.f,479.f})box({x,1042,11},{71,2088,45},5,putty);
        box({0,2073,11},{1028,61,45},5,putty);
        box({0,1231,-2803},{2582,2655,116},2,blue);
        box({0,-53,-1420},{2562,92,2892},0,floor);
        box({-681,1223,-1392},{53,2572,2851},0,plaster);
        box({718,1223,-1392},{53,2572,2851},0,dusk);
        box({0,67,-2716},{1340,136,41},3,putty);
        panel({134,1008,-2689},857,2017,54,Paint(0x617a75,GLAZE));
        box({119,1226,-2661},{327,112,12},4,honey);
        stud({455,912,-2644},37,52,brass);
        for(int i=0;i<11;i++){
            V o={-641,1513+145*sinf(i*.65f),-186.f-211*i};
            g.oval(o,vec(16),Paint(0xffba68,LAMP,3.15f),9,6);
            if(i<10)g.rod(o,o+V{0,145*(sinf((i+1)*.65f)-sinf(i*.65f)),-211},2,carbon,6);
        }
        box({-631,1110,12},{92,148,17},7,putty);
        box({-631,1110,21},{43,66,5},1,iron);
        for(float h:{1056.f,1165.f})stud({-631,h,20},3,3,iron);
        // Sideboard and the kettle's neighbouring jars.
        {
            Scope s(g,Frame{{-1506,0,0}});
            wallTiles({0,1259,2},10,6,121);
            cupboard({0,443,383},1211,797);
            box({0,875,209},{1247,58,431},12,putty);
            box({0,1514,119},{1190,56,252},7,honey);
            box({0,1821,119},{1190,45,252},7,honey);
            for(float x:{-453.f,453.f}){
                box({x,1455,63},{55,111,102},7,walnut);
                box({x,1758,63},{55,111,102},7,walnut);
            }
            for(int j=0;j<5;j++){
                herbJar({-385.f+j*163,1541,105},63,136+39*sinf(j*4),j%4==3?teal:white);
            }
            for(int j=0;j<3;j++){
                bottle({-432.f+j*108,904,146+j*42.f},47,248+29*cosf(j),j==1?crock:sage);
                herbJar({64+j*148.f,904,141},66,148+41*sinf(j*3.f+.84f),j==0?teal:putty);
            }
            plant({-203,1846,135},1.07,2);
            Dressing(g).books({-30,1846,113},12);
            box({0,1483,203},{854,9,23},2,Paint(0xffc289,LAMP,2.21));
            tools({-52,904,248});
        }
        {
            Scope s(g,Frame{{1103,0,0}});
            panel({0,1450,40},704,860,53,honey);
            card({0,1450,60},574,732,LANDSCAPE);
            box({0,438,77},{879,49,166},7,oak);
            plant({171,465,121},1.32,2,42);
        }
    }
    void shell(){
        // The stage face at +Z is open. Reveal the flat behind unusual
        // reverse angles with a distant row of books and a dark wall.
        box({0,2643,0},{4623,91,6111},1,Paint(0xc3b098,WALL));
        box({0,-58,364},{5167,111,5700},0,floor);
        box({-1878,1300,-2352},{458,2600,104},0,blue);
        box({1236,1300,-2352},{2176,2600,104},0,blue);
        box({-751,449,-2352},{1805,902,104},0,blue);
        box({-751,2448,-2352},{1805,305,104},0,blue);
        box({-220,68,-2283},{3731,133,52},5,putty);
        box({0,1300,4771},{6705,3038,111},0,blue);
        for(float sign:{-1.f,1.f}){
            float x=sign>0?2350:-2150;
            float z=sign>0?-700:-750;
            box({x,1300,(z-450-2300)/2},{101,2600,2300+z-450},0,plaster);
            box({x,1300,(z+450+4510)/2},{101,2600,4510-z-450},0,plaster);
            box({x,2328,z},{101,549,911},0,plaster);
            box({x-sign*58,57,1389},{36,119,3263},4,putty);
            box({x-sign*58,2518,273},{38,89,5281},4,blue);
        }
        {
            Scope mat(g,Frame{{0,0,23}}.turn(Y,.02f));
            box({0,0,0},{2217,7,1790},3,Paint(0xbc6147,CLOTH));
            for(float s:{-1.f,1.f}){
                for(float x:{1031.f,1050.f})box({s*x,3.8f,0},{7,.48f,1664},0,linen);
                for(float z:{811.f,831.f})box({0,3.8f,z*s},{2105,.48f,7},0,linen);
            }
        }
    }
    void environment(){
        shell();window();kitchen();
        Dressing(g).lounge();
        {
            Scope s(g,Frame{{2300,0,-700}}.turn(Y,-pi*.5f));entry();
        }
        {
            Scope s(g,Frame{{-2100,0,-750}}.turn(Y,pi*.5f));hall();
        }
    }
    void openings(const Action& a){
        door(a.door);freezer(a.freezer);casement(a.window);
        {
            Scope switchPlate(g,Frame{{-2072,1110,-119}}.turn(Y,pi*.5f).turn(X,.224f*(1-2*a.lamp)));
            box({},{38,61,12},4,white);
            box({0,22,6.4f},{14,2,1},0,sage);
        }
        Scope entry(g,Frame{{2300,0,-700}}.turn(Y,-pi*.5f));
        Dressing(g).dial({1123,2089,0},a.clock);
    }
};
} // namespace jf
