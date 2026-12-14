// Original print for the camera move in The Beach. Cut each colour pass
// separately, with the ink catching in the grain along the longer cuts.
// Coordinates use the paper space of PrintShop.
    void cut(const vector<Pair>& path,unsigned ink){
        color(ink);
        CGContextBeginPath(c);CGContextMoveToPoint(c,path[0].x,path[0].y);
        for(size_t i=1;i<path.size();i++)CGContextAddLineToPoint(c,path[i].x,path[i].y);
        CGContextClosePath(c);CGContextFillPath(c);
    }
    static unsigned tint(unsigned a,unsigned b,float k){
        V v=mix(rgb(a),rgb(b),sat(k))*255.f;
        return (unsigned(v.x)<<16)|(unsigned(v.y)<<8)|unsigned(v.z);
    }
    void ship(float x,float y,float scale){
        CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);
        CGContextScaleCTM(c,scale,scale);
        unsigned dark=0x1b2538,hull=0x663538,edge=0xf4af57;
        stroke({{-29,9},{-51,21}},.856f,dark);
        for(auto post:vector<Pair>{{-17,56},{5,72},{27,50}}){
            stroke({{post.x,4},post},1.047f,dark);
            stroke({{post.x-.61f,7},{post.x-.61f,post.y}},.193f,edge);
            stroke({{post.x-15,4},post,{post.x+9,6}},.352f,dark);
        }
        stroke({{-45,18},{-17,53},{5,68},{27,48},{39,17}},.35f,dark);
        cut({{26,43},{39,23},{27,21}},0xc05037);
        cut({{-49,19},{-30,10},{-23,44}},0xf4ac59);
        // The courses are fuller at the foot. Show a little of the
        // shaded canvas and individual seams behind the sunlit belly.
        auto sail=[&](float x,float y,float width,float h,bool shade){
            stroke({{x-width*.42f,y},{x+width*.65f,y+1}},.73f,dark);
            auto pt=[&](float u,float v){
                return Pair{x+width*(.954f*u-.386f-.241f*sinf(v*2.59f)+.102f*v*u),
                            y-h*v+.92f*u-1.65f*u*(1-u)*4.f+v*(3.91f*u*(1-u)*4.f-1.57f*u)};
            };
            auto panel=[&](float a,float b,unsigned ink){
                for(int i=0;i<10;i++){
                    float v=i*.1f;
                    cut({pt(a,v),pt(b,v),pt(b,v+.108f),pt(a,v+.108f)},ink);
                }
            };
            panel(0,1,shade?0xd06a40:0xffdd96);
            panel(.024f,.182f,shade?0xffa04b:0xfff0c3);
            panel(.765f,1,shade?0x953f37:0xf1aa61);
            panel(.935f,1,shade?0x702e31:0xbc6345);
            for(int j=1;j<6;j++){
                vector<Pair> lines;
                for(int i=0;i<9;i++)lines.push_back(pt(j*.161f,i/8.f));
                stroke(lines,.166f,shade?0xa85d3b:0xe9a660);
            }
            for(int j=0;j<2;j++)stroke({pt(.027f+j*.92f,.968f),{x+width*(j-.58f),9}},.273f,dark);
        };
        sail(27,42,16,16,true);
        sail(5,65,19,14,false);sail(5,49,25,15,false);sail(5,32,29,17,true);
        sail(-17,51,16,14,true);sail(-17,35,21,19,false);
        cut({{-41,15},{-23,10},{14,11},{23,14},{23,17},{37,17},{35,3},{27,0},
             {-25,0},{-34,6}},dark);
        cut({{-32,10},{-17,6},{27,7},{36,10},{34,13},{26,10},{-14,9}},hull);
        stroke({{-37,12},{-26,9},{-13,8},{24,9},{35,12}},.743f,edge);
        for(int i=0;i<4;i++)rect(24+3*i,13,1.36,1.676,0xffbf6e);
        for(int i=0;i<7;i++)rect(-23+7*i,5.5,2,.69,0xb9683c);
        cut({{5,71},{12,72},{17,70},{27,72},{18,66},{12,68},{5,67}},0xb62d25);
        stroke({{-27,.41f},{-6,.87f},{19,.39f},{38,.77f}},1.11f,0xf7b254);
        CGContextRestoreGState(c);
    }
    void inlet(){
        Dice dice{98145};
        unsigned terra=0xbc4a40,cream=0xffdf94,white=0xfff3c5;
        unsigned blue=0x236e82,dark=0x10283d,midnight=0x122137;
        rect(0,0,210,297,0xfdf3d5);
        rect(5,5,200,287,0x665547);rect(5.5f,5.5f,199,286,0xffedc3);
        CGContextSaveGState(c);
        CGContextClipToRect(c,CGRectMake(8,8,194,281));
        // Sky and a fringe of higher, cooler clouds.
        for(int j=0;j<427;j++){
            float f=j/426.f;
            unsigned k=f<.27f?tint(0x8a3745,terra,f/.27f):tint(terra,cream,(f-.27f)/.73f);
            rect(7,289-j*.413f,196,.764f,k);
        }
        for(int j=0;j<32;j++){
            float x=dice.range(-71,198),y=dice.range(198,292);
            float w=dice.range(24,103),h=dice.range(.37f,4.21f);
            CGContextSetAlpha(c,dice.range(.1f,.24f));
            cut({{x,y},{x+w*.67f,y+h*.77f},{x+w,y+h},{x+w*.861f,y},{x+w*.34f,y-h*.5f}},cream);
        }
        CGContextSetAlpha(c,1);
        float sx=65,sy=211;
        stroke({{6,203},{93,204},{116,205}},.74f,0xef9971);
        for(float r:{47.f,44.f,41.f,39.f}){
            CGContextSetAlpha(c,r==39?1.f:.124f);dot(sx,sy,r,white);
        }
        for(int i=0;i<8;i++){
            float y=184+4.97f*i+(i%2?2:0);
            float a=i%3?16+9.f*i:-35;
            float w=i%3?dice.range(31,92):dice.range(63,114);
            cut({{a,y},{a+w*.56f,y+1.61f},{a+w,y+1.39f},{a+.72f*w,y-.133f}},0xffdb84);
        }
        for(int i=0;i<5;i++){
            float x=114+i*14.2f,y=222+6*i+(i%2?7:1);
            float d=i==1?1.3f:.78f;
            cut({{x-8*d,y+3*d},{x-4*d,y+2.7f*d},{x-.3f,y},{x+3*d,y+3*d},
                 {x+8*d,y+5*d},{x+3*d,y+1.4f*d},{x,y-1.9f*d},{x-4*d,y+1.3f*d}},dark);
        }
        // Saw-cut coastal ridges and receding bands of humid air.
        auto coast=[&](vector<Pair> ridge,unsigned col,unsigned face,float light){
            vector<Pair> path={ridge[0]};
            for(size_t i=1;i<ridge.size();i++){
                auto a=ridge[i-1],b=ridge[i];
                int n=int(fabsf(b.x-a.x))+4;
                for(int j=1;j<n;j++){
                    float u=float(j)/n;
                    path.emplace_back(mix(a.x,b.x,u),mix(a.y,b.y,u)+dice.sym()*.88f);
                }
                path.push_back(b);
            }
            path.emplace_back(ridge.back().x,108);path.emplace_back(ridge.front().x,108);cut(path,col);
            for(size_t i=1;i<ridge.size();i++){
                auto a=ridge[i-1],b=ridge[i];
                if((b.y-a.y)*light<3)continue;
                float x=light>0?b.x:a.x,y=light>0?b.y:a.y;
                float h=fabsf(b.y-a.y);
                cut({a,b,{x+light*(-6),y-.6f*h},{x+light*1.47f,y-1.44f*h},
                     {x-6*light,y-h} },face);
            }
        };
        coast({{0,170},{22,165},{35,174},{60,161},{83,176},{91,175},{117,141},{170,169},{214,135}},
              0xdb7960,0xf7a65e,1);
        coast({{0,189},{19,177},{43,144},{57,150},{77,133},{91,139},{134,151},{166,189},{184,180},{210,192}},
              0x805064,0xb75a50,1);
        coast({{0,176},{17,169},{28,138},{43,128},{62,124},{83,115},{137,121},{169,154},{188,158},{210,180}},
              0x38435c,0x604158,1);
        coast({{0,130},{24,123},{38,115},{65,111},{118,113},{168,118},{177,130},{187,132},{210,161}},
              0x15374a,0x225064,-1);
        // Water, light path and a cropped foreground beach.
        for(int i=0;i<222;i++)
            rect(6,117-i*.5f,201,.93f,tint(0x52989b,0x124052,i/187.f));
        for(int i=0;i<526;i++){
            float y=dice.range(11,118),w=dice.range(.53f,24),x=dice.range(-12,204);
            float t=(118-y)/108,h=dice.range(.14f,.51f+1.33f*t);
            cut({{x,y},{x+.48f*w,y+h},{x+w,y+.78f*h},{x+.69f*w,y-.19f*h}},
                i%2?tint(0x86ada3,blue,t):tint(blue,dark,t));
        }
        for(int j=0;j<139;j++){
            float f=j/139.f,y=117-96*f;
            float x=64+dice.sym()*(13+26*f),w=dice.range(3,21);
            rect(x-w*.44f,y,w,dice.range(.17f,1.89f),j%4?tint(white,0xe68943,f):cream);
        }
        for(int j=0;j<37;j++){
            float k=j/37.f;
            float x=124+dice.sym()*29-9*k;
            rect(x-6,96-k*34,dice.range(3,21),.84f,dice()>.33f?0x173348:0xc17553);
        }
        ship(126,94,.973f);
        for(int j=0;j<3;j++){
            float y=10-4.8f*j;
            cut({{190,y+55},{144,y+47},{111,y+32},{75,y+28},{26,y+8},{21,4},{210,4},{210,68}},
                 j==0?0xb1d3b7:j==1?0xf8e4af:0xe19b65);
        }
        cut({{0,57},{28,52},{51,27},{83,21},{142,0},{0,0}},dark);
        cut({{128,0},{178,46},{211,61},{211,0}},midnight);
        auto palm=[&](float x,float y,float h,float lean){
            auto at=[&](float u){return P{x+lean*u*u,y+h*u};};
            vector<Pair> stem;
            for(int i=0;i<=14;i++)stem.push_back(at(i/14.f));
            stroke(stem,h*.055f,midnight);
            for(int j=0;j<13;j++){
                float side=j%2?-1:1;
                float k=(j/2-3)*.29f;
                P p=at(1);
                P b=p+h*P{side*(.36f-.13f*sq(k)),k*.27f-.027f};
                P d=p+h*P{side*.24f,.21f+k*.299f};
                vector<Pair> frond;
                for(int i=0;i<=18;i++){
                    float t=i/18.f;
                    P q=mix(mix(p,d,t),mix(d,b,t),t);
                    frond.push_back(q);
                    stroke({q,q+P{.078f*side,-dice.range(.04f,.173f)}*(h*(1-t*t))},.96f,midnight);
                }
                stroke(frond,h*.019f,midnight);
            }
        };
        palm(8,14,99,16);palm(21,22,57,21);palm(207,15,81,-26);
        for(int j=0;j<337;j++){
            float x=dice.range(3,206),k=(x-103)/99;
            float y=10+29*sq(k)+2*cosf(x*.124f),w=dice.range(.53f,2.32f);
            float dx=5*dice.sym()+4*k,h=dice.range(2,14);
            cut({{x-w,y-9},{x+dx*.29f-w,y},{x+dx,y+h},{x+dx*.37f+w,y},{x+w,y-7}},midnight);
        }
        // Flecks and dry brush streaks are fixed on the paper.
        for(int i=0;i<12546;i++){
            CGContextSetAlpha(c,dice.range(.039f,.136f));
            rect(dice.range(8,202),dice.range(8,289),dice.range(.086f,1.06f),dice.range(.116f,.34f),i%3?white:midnight);
        }
        CGContextRestoreGState(c);
    }
